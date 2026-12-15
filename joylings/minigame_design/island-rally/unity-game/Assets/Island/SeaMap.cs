using UnityEngine;

namespace Island
{
    // 觸控與上色共用同一份分區索引，連線座位的底色也取自這裡。
    public sealed class SeaMap
    {
        const int Width = 1250, Height = 750;
        public static readonly Color32 Paper = new(255,250,240,255);
        static readonly Color32[] Fills = {
            new(241,235,219,255),
            new(244,196,207,255), // 牡羊座
            new(194,221,186,255), // 金牛座
            new(187,199,237,255), // 雙子座
            new(244,184,169,255), // 巨蟹座
            new(247,223,159,255), // 獅子座
            new(228,201,237,255), // 處女座
            new(175,225,215,255), // 天秤座
            new(214,168,196,255), // 天蠍座
            new(245,201,158,255), // 射手座
            new(205,184,171,255), // 摩羯座
            new(180,220,239,255), // 水瓶座
            new(190,175,226,255), // 雙魚座
        };
        public static Color Team(int sign) => Fills[sign];
        readonly byte[] ids = new byte[Width*Height];
        readonly byte[] coverage = new byte[Width*Height];
        readonly Color32[] pixels = new Color32[Width*Height];
        readonly Color32[,] colors = new Color32[Fills.Length, 16];
        public readonly Texture2D Land = new Texture2D(Width,Height,TextureFormat.RGBA32,false);
        Stage current;
        int painted = -1;

        public SeaMap()
        {
            Land.wrapMode = TextureWrapMode.Clamp;
            for (int t=0; t<Fills.Length; t++)
            for (int i=0; i<16; i++) colors[t,i] = Color32.Lerp(Paper,Fills[t],i/15f);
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
                pixels[p] = ids[p]==0 ? Paper : colors[b.Sign(b.Bases[ids[p]-1].Team), coverage[p]];
            Land.SetPixels32(pixels);
            Land.Apply(false);
        }

        // 圓角外框、微彎分界與原有據點共用同一套座標。只在邊線一帶做反鋸齒。
        void Bake(int level)
        {
            var ports = current.Ports;
            float seed = level*7.3f;
            const float radius=59;
            for (int j=0; j<Height; j++)
            {
                float y = (j+.5f)*.8f;
                float drift = Mathf.Sin(y*.039f+seed)*2.5f;
                for (int i=0; i<Width; i++)
                {
                    int p = (Height-1-j)*Width+i;
                    float x = (i+.5f)*.8f;
                    float u = x + drift + 1.2f*Mathf.Sin(y*.021f+x*.043f);
                    float v = y + 2.6f*Mathf.Cos(x*.041f+seed) + 1.2f*Mathf.Cos(x*.017f+y*.044f);
                    float rx = Mathf.Max(0,Mathf.Abs(u-500)-(486-radius));
                    float ry = Mathf.Max(0,Mathf.Abs(v-300)-(286-radius));
                    float edge = radius-Mathf.Sqrt(rx*rx+ry*ry);
                    if (edge<=0) { ids[p]=0; continue; }
                    int first = 0;
                    float a = 1e7f, b = 1e7f;
                    for (int k=0; k<ports.Length; k++)
                    {
                        float dx = u-ports[k].X, dy = v-ports[k].Y;
                        float sq = dx*dx+dy*dy;
                        if (sq < a) { b=a; a=sq; first=k; }
                        else if (sq < b) b=sq;
                    }
                    ids[p] = (byte)(first+1);
                    float line = (Mathf.Sqrt(b)-Mathf.Sqrt(a))*.5f-2.25f;
                    coverage[p] = (byte)Mathf.Clamp(Mathf.RoundToInt(15*Mathf.Min(edge,line)),0,15);
                }
            }
        }
    }
}
