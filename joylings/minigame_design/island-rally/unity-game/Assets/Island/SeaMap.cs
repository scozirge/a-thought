using UnityEngine;

namespace Island
{
    // 海岸和內陸共用同一份區域索引，所以點在邊界也以看見的色塊為準。
    public sealed class SeaMap
    {
        const int Width = 1250, Height = 750;
        readonly byte[] ids = new byte[Width*Height];
        readonly byte[] shades = new byte[Width*Height];
        readonly Color32[] pixels = new Color32[Width*Height];
        readonly Color32[,] colors = new Color32[Match.Capacity+1, 256];
        public readonly Texture2D Land = new Texture2D(Width,Height,TextureFormat.RGBA32,false);
        public readonly Texture2D Sea = new Texture2D(256,256,TextureFormat.RGB24,false);
        Stage current;
        int painted = -1;

        public SeaMap()
        {
            Sea.wrapMode = Land.wrapMode = TextureWrapMode.Clamp;
            var water = new Color32[256*256];
            for (int y = 0; y < 256; y++)
            for (int x = 0; x < 256; x++)
            {
                float u = x/255f-.5f, v = y/255f-.5f;
                float t = (u*u+v*v)*1.95f + .06f*Mathf.Sin(9*u+6*v);
                water[x+y*256] = Color32.Lerp(new Color32(137,237,228,255),new Color32(61,182,230,255),t);
            }
            Sea.SetPixels32(water);
            Sea.Apply(false,true);
            var light = new Color32[] { new(255,242,183,255), new(107,204,255,255), new(255,156,132,255), new(211,166,255,255), new(255,210,88,255),
                new(178,237,118,255), new(255,180,227,255), new(103,243,223,255), new(221,176,132,255) };
            var dark = new Color32[] { new(249,210,126,255), new(49,143,250,255), new(255,93,97,255), new(153,103,237,255), new(249,151,39,255),
                new(82,184,78,255), new(239,78,177,255), new(13,181,174,255), new(162,100,67,255) };
            for (int t=0; t<light.Length; t++)
            for (int i=0; i<256; i++) colors[t,i] = Color32.Lerp(dark[t], light[t], i / 255f);
        }

        public void Load(Battle b)
        {
            if (current != b.Stage)
            {
                current = b.Stage;
                Bake(b.Level);
            }
            painted = -1;
            Paint(b);
        }

        public int Hit(float x,float y)
        {
            if (x < 0 || x >= 1000 || y < 0 || y >= 600) return -1;
            return ids[(Height-1-(int)(y*1.25f))*Width+(int)(x*1.25f)]-1;
        }

        public void Paint(Battle b)
        {
            if (painted == b.Revision) return;
            painted = b.Revision;
            for (int p=0; p<ids.Length; p++)
                if (ids[p]>0 && shades[p]>0) pixels[p] = colors[b.Bases[ids[p]-1].Team, shades[p]];
            Land.SetPixels32(pixels);
            Land.Apply(false);
        }

        // 將各據點的距離場平滑接起來。海岸疊上沙、碎浪與兩層淺灘。
        void Bake(int level)
        {
            var ports = current.Ports;
            float r = current.Radius;
            float seed = level*7.3f;
            for (int j=0; j<Height; j++)
            {
                float y = (j+.5f)*.8f;
                float drift = Mathf.Sin(y*.034f+seed)*11 + Mathf.Cos(y*.075f)*4;
                for (int i=0; i<Width; i++)
                {
                    int p = (Height-1-j)*Width+i;
                    float x = (i+.5f)*.8f;
                    float u = x + drift + 9*Mathf.Sin(y*.017f+x*.026f) + 3*Mathf.Sin(y*.13f+x*.085f+seed);
                    float v = y + 9*Mathf.Cos(x*.041f+seed) + 7*Mathf.Cos(x*.017f+y*.022f) + 3*Mathf.Sin(x*.114f-y*.09f);
                    int first = 0;
                    float a = 1e7f, b = 1e7f;
                    for (int k=0; k<ports.Length; k++)
                    {
                        float dx = u-ports[k].X, dy = v-ports[k].Y;
                        float sq = dx*dx+dy*dy;
                        if (sq < a) { b=a; a=sq; first=k; }
                        else if (sq < b) b=sq;
                    }
                    a = Mathf.Sqrt(a);
                    float gap = Mathf.Sqrt(b)-a;
                    float blend = Mathf.Max(0,100-gap);
                    float edge = r - a + blend*blend*.0025f + Mathf.Sin(.054f*u+.043f*v)*6;
                    // 靠邊的海岸平緩收束，避免旋轉或縮放時切到外緣。
                    float margin = Mathf.Min(Mathf.Min(x,1000-x),Mathf.Min(y,600-y)) - 27
                        + 4*Mathf.Cos(.079f*u+.081f*v);
                    float m = Mathf.Max(0,64-Mathf.Abs(margin-edge));
                    edge = Mathf.Min(edge,margin)-m*m/256;
                    ids[p] = (byte)(edge >= 1 ? first+1 : 0);
                    shades[p] = 0;
                    if (edge < -21) pixels[p] = default;
                    else if (edge < -17) pixels[p] = new Color32(192,255,251,90);
                    else if (edge < -8) pixels[p] = new Color32(133,248,234,200);
                    else if (edge < -5) pixels[p] = new Color32(222,255,250,235);
                    else if (edge < 0) pixels[p] = new Color32(41,160,182,180);
                    else if (edge < 5) pixels[p] = new Color32(199,130,63,255);
                    else if (edge < 12) pixels[p] = new Color32(255,207,119,255);
                    else if (edge < 17 || gap < 8) pixels[p] = new Color32(255,253,223,255);
                    else
                    {
                        float t = (ports[first].Y-y)*.5f + (ports[first].X-x)*.20f + 146;
                        t += 17*Mathf.Sin(u*.036f+v*.018f) + 5*Mathf.Sin(v*.07f);
                        if (edge<22 || gap<16) t -= 75;
                        else if (edge<26) t += 46;
                        shades[p]=(byte)Mathf.Clamp(t,1,255);
                    }
                }
            }
        }
    }
}
