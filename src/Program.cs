using System.Runtime.InteropServices.JavaScript;

public static partial class SandLab
{
    private const int Width = 320, Height = 200;
    private enum Material : byte { Empty, Sand, Water, Stone, Wood, Plant, Oil, Fire, Smoke }
    private readonly record struct Cell(Material Kind, byte Tone, byte Life);
    private static readonly Cell[] Cells = new Cell[Width * Height];
    private static readonly uint[] Updated = new uint[Cells.Length];
    private static readonly uint[] Pixels = GC.AllocateArray<uint>(Cells.Length, pinned: true);
    private static uint tick;
    private static readonly Random Rng = new();

    // Palette entries are packed once, in the byte order expected by ImageData.
    private static readonly uint[][] Colors = [
        Pack(0x101322, 0x111524, 0x121626, 0x131728),
        Pack(0xe39346, 0xf7b658, 0xffcb70, 0xffdc8d),
        Pack(0x2674ca, 0x277cd5, 0x287ed6, 0x3490df),
        Pack(0x49475e, 0x585670, 0x62617a, 0x71718b),
        Pack(0x8d5137, 0x985a3b, 0xb46e45, 0xc88554),
        Pack(0x228777, 0x30a882, 0x60cc89, 0xa0db75),
        Pack(0x824d95, 0x90539e, 0x985ca5, 0xab62b0),
        Pack(0xf94731, 0xff7237, 0xffab31, 0xffeb89),
        Pack(0x393745, 0x504956, 0x665765, 0x83717b)
    ];
    private static readonly uint WaterLine = Pack(0x6cdaff)[0];

    private static uint[] Pack(params uint[] rgb) => Array.ConvertAll(rgb, c =>
        0xff000000 | (c & 0xff) << 16 | (c & 0xff00) | c >> 16);

    public static void Main() { }

    private static Cell Make(Material kind) => new(kind, (byte)Rng.Next(4), kind switch
    {
        Material.Fire => (byte)Rng.Next(16, 52),
        Material.Smoke => (byte)Rng.Next(18, 60),
        _ => 0
    });

    [JSExport]
    public static void Reset(bool landscape)
    {
        Array.Clear(Cells);
        if (landscape) Landscape();
    }

    [JSExport]
    public static void Stroke(int x0, int y0, int x1, int y1, int radius, int tool)
    {
        var material = (Material)tool;
        int length = Math.Max(Math.Abs(x1 - x0), Math.Abs(y1 - y0));
        int divisor = Math.Max(1, length);
        for (int i = 0; i <= length; i++)
        {
            int cx = x0 + (x1 - x0) * i / divisor, cy = y0 + (y1 - y0) * i / divisor;
            for (int y = Math.Max(0, cy - radius); y <= Math.Min(Height - 1, cy + radius); y++)
            for (int x = Math.Max(0, cx - radius); x <= Math.Min(Width - 1, cx + radius); x++)
            {
                if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > radius * radius) continue;
                ref var cell = ref Cells[y * Width + x];
                if (material == Material.Empty)
                    cell = default;
                else if (cell.Kind is Material.Empty or Material.Smoke ||
                    (cell.Kind == Material.Water && material is Material.Sand or Material.Stone) ||
                    (material == Material.Fire && cell.Kind is Material.Wood or Material.Plant or Material.Oil))
                    cell = Make(material);
            }
        }
    }

    private static void Step()
    {
        tick++;
        for (int y = Height - 1; y >= 0; y--)
        {
            int stride = Rng.Next(2) == 0 ? 1 : -1;
            int x = stride > 0 ? 0 : Width - 1;
            for (; (uint)x < Width; x += stride)
            {
                int i = y * Width + x;
                Material kind = Cells[i].Kind;
                if (kind is Material.Empty or Material.Stone or Material.Wood or Material.Plant || Updated[i] == tick) continue;
                int side = Rng.Next(2) == 0 ? 1 : -1;
                if (kind is Material.Fire or Material.Smoke)
                {
                    Rise(i, x, side);
                    continue;
                }
                if (y + 1 < Height)
                {
                    if (Sink(i, i + Width, kind)) continue;
                    if ((uint)(x + side) < Width && Sink(i, i + Width + side, kind)) continue;
                    if ((uint)(x - side) < Width && Sink(i, i + Width - side, kind)) continue;
                }
                if (kind == Material.Sand || (kind == Material.Oil && Rng.Next(3) != 0)) continue;
                if (!Flow(i, x, side)) Flow(i, x, -side);
            }
        }
    }

    private static void Swap(int i, int j)
    {
        (Cells[i], Cells[j]) = (Cells[j], Cells[i]);
        Updated[i] = Updated[j] = tick;
    }

    private static bool Sink(int i, int j, Material kind)
    {
        Material below = Cells[j].Kind;
        if (below is Material.Empty or Material.Smoke ||
            (below == Material.Water && kind == Material.Sand) ||
            (below == Material.Oil && kind != Material.Oil))
        {
            Swap(i, j);
            return true;
        }
        return false;
    }

    private static bool Flow(int i, int x, int side)
    {
        int end = i;
        for (int k = 1; k <= 4 && (uint)(x + k * side) < Width; k++)
        {
            if (Cells[end + side].Kind != Material.Empty) break;
            end += side;
            if (end + Width < Cells.Length && Cells[end + Width].Kind == Material.Empty) break;
        }
        if (end == i) return false;
        Swap(i, end);
        return true;
    }

    private static void Rise(int i, int x, int side)
    {
        var c = Cells[i];
        if (c.Kind == Material.Fire)
        {
            ReadOnlySpan<int> neighbors = [i - Width, i + Width, x > 0 ? i - 1 : -1, x < Width - 1 ? i + 1 : -1];
            foreach (int j in neighbors)
            {
                if ((uint)j >= Cells.Length) continue;
                if (Cells[j].Kind == Material.Water)
                {
                    Cells[i] = Make(Material.Smoke);
                    return;
                }
                int chance = Cells[j].Kind switch { Material.Oil => 2, Material.Plant => 4, Material.Wood => 16, _ => 0 };
                if (chance != 0 && Rng.Next(chance) == 0)
                {
                    Cells[j] = Make(Material.Fire);
                    Updated[j] = tick;
                }
            }
        }
        if (c.Life <= 1 || i < Width)
        {
            Cells[i] = c.Kind == Material.Fire && Rng.Next(3) == 0 ? Make(Material.Smoke) : default;
            return;
        }
        Cells[i] = c with { Life = (byte)(c.Life - 1) };
        int next = i - Width;
        if ((uint)(x + side) < Width && (Rng.Next(3) == 0 || Cells[next].Kind != Material.Empty)
            && Cells[next + side].Kind == Material.Empty) next += side;
        if (Cells[next].Kind == Material.Empty) Swap(i, next);
    }

    [JSExport]
    public static unsafe int Frame(int steps)
    {
        for (int n = 0; n < steps; n++) Step();
        for (int i = 0; i < Cells.Length; i++)
        {
            Cell cell = Cells[i];
            Pixels[i] = cell.Kind switch
            {
                Material.Empty => Colors[0][i / (Width * 50)],
                Material.Water when i < Width || Cells[i - Width].Kind == Material.Empty => WaterLine,
                Material.Fire => Colors[7][Math.Min(3, cell.Life / 12)],
                Material.Smoke => Colors[8][cell.Life / 15],
                _ => Colors[(int)cell.Kind][cell.Tone]
            };
        }
        fixed (uint* address = Pixels) return (int)address;
    }
}
