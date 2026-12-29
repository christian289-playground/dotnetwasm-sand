public static partial class SandLab
{
    // Every part of the starting scene is editable material, including the dam.
    private static void Landscape()
    {
        void Rock(int left, int right, int top, int depth)
        {
            for (int x = left; x < right; x++)
            {
                double t = (double)(x - left) / (right - left);
                int bottom = Math.Min(Height, top + 4 + (int)(depth * Math.Sin(t * Math.PI)) + Rng.Next(4));
                for (int y = top; y < bottom; y++) Cells[y * Width + x] = Make(Material.Stone);
                for (int y = top - Rng.Next(1, 5); y < top; y++) Cells[y * Width + x] = Make(Material.Plant);
            }
        }

        void Line(int x, int y, int endX, int endY, int radius, Material kind) =>
            Stroke(x, y, endX, endY, radius, (int)kind);

        void Tree(int x, int y, int h)
        {
            Line(x, y, x, y - h, 2, Material.Wood);
            Line(x, y - h / 3, x - 11, y - h + 4, 1, Material.Wood);
            Line(x, y - h / 2, x + 11, y - h, 1, Material.Wood);
            for (int k = 0; k < 28; k++)
            {
                int cx = x + Rng.Next(-14, 15), cy = y - h + Rng.Next(-9, 4);
                Line(cx, cy, cx, cy, Rng.Next(3, 8), Material.Plant);
            }
        }

        for (int x = 0; x < Width; x++)
        {
            int bed = 194 - (int)(10 * Math.Cos(x * .057)) - Rng.Next(3);
            for (int y = 170; y < Height; y++) Cells[y * Width + x] = Make(y < bed ? Material.Water : Material.Sand);
        }
        Rock(0, 83, 115, 52);
        Rock(225, 320, 129, 44);
        Rock(120, 203, 150, 12);
        Tree(28, 111, 30);
        Tree(263, 125, 38);
        Tree(297, 125, 21);
        Line(76, 114, 121, 149, 2, Material.Wood);
        Line(198, 149, 228, 128, 2, Material.Wood);

        // Two sloped chutes with a central gap for the falling particles.
        Line(79, 24, 121, 67, 2, Material.Stone);
        Line(142, 67, 183, 24, 2, Material.Stone);
        for (int y = 25; y < 65; y++)
        for (int x = 80 + y - 25; x < 183 - (y - 25); x++)
            if (Cells[y * Width + x].Kind == Material.Empty) Cells[y * Width + x] = Make(Material.Sand);
        Line(133, 92, 163, 99, 2, Material.Stone);
        Line(203, 12, 203, 58, 2, Material.Stone);
        Line(203, 58, 259, 58, 2, Material.Stone);
        Line(259, 58, 259, 12, 2, Material.Stone);
        Line(230, 58, 232, 58, 3, Material.Empty);
        for (int y = 23; y < 56; y++)
        for (int x = 206; x < 257; x++) Cells[y * Width + x] = Make(Material.Water);
    }
}
