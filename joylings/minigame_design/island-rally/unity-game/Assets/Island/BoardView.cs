using System;
using System.Collections.Generic;
using UnityEngine;

namespace Island
{
    public sealed partial class IslandGame
    {
        [Serializable] class Sheet { public Frame[] frames = null; }
        [Serializable] class Frame
        {
            public string name = "";
            public int x = 0, y = 0, w = 0, h = 0;
        }
        Texture2D atlas;
        readonly Dictionary<string,Rect> uv = new Dictionary<string,Rect>();
        static readonly Color Ink = new Color32(28,77,44,255);
        static readonly Color Paper = SeaMap.Paper;
        static readonly Color Pale = SeaMap.Team(0);
        static readonly Color Sun = new Color32(250,218,155,255);
        static readonly Color Orange = new Color32(238,119,57,255);
        static readonly Color Teal = new Color32(16,155,107,255);
        static readonly Color Peach = SeaMap.Team(4);
        static readonly Color Veil = new Color32(24,55,35,108);
        static readonly string[] Signs = SpriteNames("sign");
        static readonly string[] Badges = SpriteNames("badge");
        static string[] SpriteNames(string prefix)
        {
            var array=new string[Roster.Count+1];
            for(int i=1;i<array.Length;i++) array[i]=prefix+i;
            return array;
        }
        static readonly string[] Digits = {"0","1","2","3","4","5","6","7","8","9"};

        void LoadArt()
        {
            atlas = Resources.Load<Texture2D>("art");
            foreach (var f in JsonUtility.FromJson<Sheet>(Resources.Load<TextAsset>("frames").text).frames)
                uv.Add(f.name,new Rect((float)f.x/atlas.width,1-(float)(f.y+f.h)/atlas.height,(float)f.w/atlas.width,(float)f.h/atlas.height));
        }

        static Rect Box(float x,float y,float width,float height) => new Rect(x-width/2,y-height/2,width,height);
        static Color White(float alpha) => new Color(1,1,1,alpha);
        void Stamp(string name, Vector2 p, float size) => Sprite(name,p.x,p.y,size,Color.white);
        void Sprite(string name, float x,float y,float size,Color tint)
        {
            var frame=uv[name];
            Shape(name,Box(x,y,size,size*frame.height*atlas.height/(frame.width*atlas.width)),tint);
        }
        void Shape(string name,Rect bounds,Color tint)
        {
            GUI.color=tint;
            GUI.DrawTextureWithTexCoords(bounds,atlas,uv[name]);
            GUI.color=Color.white;
        }
        static void Panel(Rect rect, float round, Color color)
        {
            GUI.DrawTexture(rect,Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,color,0,round);
        }

        void Number(int n, float x,float y,float size, Color color)
        {
            float d = n>=10 ? size*.325f : 0;
            if(n>=10) Sprite(Digits[n/10],x-d,y,size*.75f,color);
            Sprite(Digits[n%10],x+d,y,size*.75f,color);
        }

        void Label(string text, float x,float y,float size, Color color)
        {
            x-=size*(text.Length-1)*.5f;
            foreach (var ch in text)
            {
                Sprite(ch.ToString(),x,y,size*1.1f,color);
                x+=size;
            }
        }

        void OnGUI()
        {
            if(Event.current.type!=EventType.Repaint || battle==null) return;
            GUI.matrix=Matrix4x4.Scale(new Vector3(density,density,1));
            Panel(new Rect(0,0,w,h),0,Paper);
            if (DrawMenu()) { GUI.matrix=Matrix4x4.identity; return; }
            var old=GUI.matrix;
            // 先繞地圖中心轉向，再套用實體像素倍率。高解析度手機的觸控與地圖共用同一原點。
            GUI.matrix=old*Matrix4x4.TRS(center,Quaternion.Euler(0,0,portrait?-90:0),Vector3.one);
            GUI.DrawTexture(Box(0,0,1000*mapScale.x,600*mapScale.y),map.Land);
            GUI.matrix=old;
            foreach (var wave in battle.Waves) Flight(wave);
            for(int i=0;i<battle.Bases.Length;i++) BaseIcon(i);
            if(page==Page.Game)
            {
                if (battle.Online) MatchHeader();
                else Header();
                if(selected>=0 && dragging) Guide(spots[selected], aim>=0?spots[aim]:pointer,1);
                if(battle.Level==0 && !battle.Started && selected<0) Teach();
            }
            else if (battle.Online) RoundDialog();
            else Overlay();
            GUI.matrix=Matrix4x4.identity;
        }

        void BaseIcon(int index)
        {
            var b=battle.Bases[index];
            var p=spots[index];
            float hit=Mathf.Max(0,1-(battle.Tick-b.LastHit+accumulator*Battle.Hz)/4f);
            float t=(battle.Tick-b.Changed+accumulator*Battle.Hz)/11f;
            float size=marker*(1+hit*.05f);
            if(t<1)
            {
                for(int j=0;j<6;j++)
                {
                    float a=j*Mathf.PI/3;
                    var q=p+new Vector2(Mathf.Sin(a),Mathf.Cos(a))*size*(.52f+t*.42f);
                    Sprite("spark",q.x,q.y,size*.21f,White(1-t));
                }
            }
            if(selected==index || aim==index)
            {
                float ring=marker*(1.38f+.035f*Mathf.Sin(clock*8));
                Sprite("ring",p.x,p.y,ring*1.07f,Paper);
                Sprite("ring",p.x,p.y,ring,Ink);
            }
            bool occupied=b.Team!=0;
            if(occupied)
            {
                float bob=Mathf.Sin(clock*2.8f+index)*.012f;
                Sprite(Signs[battle.Sign(b.Team)],p.x,p.y-size*(.25f+bob),size*.95f,Color.white);
            }
            float digits=Mathf.Min(size*.56f,Mathf.Max(23,size*(occupied?.49f:.44f)));
            Number(b.Count,p.x,p.y+(occupied?size*.35f:0),digits,Ink);
        }

        void Flight(Wave wave)
        {
            var a=spots[wave.From];
            var d=spots[wave.To]-a;
            var side=new Vector2(-d.y,d.x).normalized;
            string badge=Badges[battle.Sign(wave.Team)];
            // 同一列每隔兩個模擬步出發。按畫面上的間距限制直徑，保留小螢幕的辨識度。
            float distance=d.magnitude;
            float size=Mathf.Max(14,Mathf.Min(token*.28f,2.02f*distance/wave.Travel));
            for (int i=wave.Arrived;i<wave.Size;i++)
            {
                float ticks=battle.Tick+accumulator*Battle.Hz-wave.Start-wave.Offset(i);
                if(ticks<0) break;
                float t=Mathf.Clamp01(ticks/wave.Travel);
                float wiggle=.045f*Mathf.Sin(i*4.1f+t*8);
                float lane=((i%3)-1+wiggle)*size*1.10f;
                float curve=Mathf.Sin(t*Mathf.PI)*Mathf.Min(distance*.16f, token*.81f);
                var p=a+d*t+side*(lane+curve);
                Stamp(badge,p,size);
            }
        }

        void CooldownClock(float y)
        {
            float x=w*.5f,size=38*ui;
            int ticks=Cooldown;
            if(ticks==0)
            {
                Sprite("clock",x,y,size,Teal);
                Sprite("check",x,y,size*.55f,Teal);
                return;
            }
            // 由模擬剩餘時間推算角度，暫停、重連與房主校正都跟著同一個計時器。
            float t=Mathf.Clamp(1-(ticks-accumulator*Battle.Hz)/Battle.CooldownTicks,0,.99f);
            Sprite("clock",x,y,size,Orange);
            var old=GUI.matrix;
            GUI.matrix=old*Matrix4x4.TRS(new Vector3(x,y,0),Quaternion.Euler(0,0,t*360),Vector3.one);
            Sprite("needle",0,0,size,Orange);
            GUI.matrix=old;
        }

        void Header()
        {
            foreach(var c in controls)
            {
                if(c.id>=0) break;
                var p=c.Bounds.center;
                if (c.id!=Menu) Stamp(c.id==Pause?"pause":"restart",p,27*ui);
                else
                {
                    CooldownClock(p.y);
                    Sprite("menu",p.x-41*ui,p.y,24*ui,Color.white);
                    Sprite("第",p.x-14*ui,p.y,24*ui,Ink);
                    Number(battle.Level+1,p.x+14*ui,p.y,battle.Level==9?23*ui:28*ui,Ink);
                    Sprite("關",p.x+42*ui,p.y,24*ui,Ink);
                }
            }
        }

        void Button(Control c)
        {
            var r=c.Bounds;
            if(pressed==c.id) r.y+=3*ui;
            if(r.width>r.height*1.2f) Shape("pill",r,Ink);
            else Sprite("disc",r.center.x,r.center.y,r.width,Ink);
        }

        void Guide(Vector2 a, Vector2 b, float alpha)
        {
            float length=(b-a).magnitude;
            if(length<token*.6f) return;
            var unit=(b-a)/length;
            float end=length-(aim<0 && selected>=0?7:token*.54f);
            for(float at=token*.54f;at<end;at+=token*.175f)
            {
                var p=a+unit*at;
                Sprite("disc",p.x,p.y,token*.134f,White(alpha));
                Sprite("disc",p.x,p.y,token*.089f,new Color(Ink.r,Ink.g,Ink.b,alpha));
            }
        }

        void Teach()
        {
            float t=clock%3.45f;
            float alpha=Mathf.Clamp01(Mathf.Min(t*5,(2.65f-t)*4));
            float slide=Mathf.SmoothStep(0,1,(t-.44f)/1.7f);
            var start = spots[0];
            var dest = spots[1];
            Guide(start,dest,.5f*alpha);
            var tip=Vector2.Lerp(start,dest,slide)+new Vector2(.08f,.21f)*token;
            float size=token*.64f;
            Sprite("hand",tip.x+size*.29f,tip.y+size*.46f,size,White(alpha));
            float mid=h-31*ui;
            Shape("pill",Box(w/2,mid,212*ui,46*ui),Sun);
            Label("從",w/2-65*ui,mid,22*ui,Ink);
            Sprite(Signs[soloSign],w/2-32*ui,mid,41*ui,Color.white);
            Label("拖到別區",w/2+34*ui,mid,22*ui,Ink);
        }

        void Overlay()
        {
            Panel(new Rect(0,0,w,h),0,Veil);
            float x=w/2, y=h/2;
            if(page==Page.Levels)
            {
                var first=controls[1].Bounds;
                float top=controls[0].Bounds.center.y;
                float bottom=controls[controls.Count-1].Bounds.yMax;
                float margin=Mathf.Min(20*ui,first.xMin-5);
                Panel(new Rect(first.xMin-margin,top-36*ui,w-2*(first.xMin-margin),bottom-top+36*ui+margin),26*ui,Paper);
                Label("選關",x,top,30*ui,Ink);
                Stamp("close",controls[0].Bounds.center,26*ui);
                for(int i=0;i<10;i++)
                {
                    var c=controls[i+1];
                    bool current=battle.Level==i;
                    var color=current?Ink:(Cleared(i)?Sun:Pale);
                    Panel(c.Bounds,18*ui,color);
                    var p=c.Bounds.center;
                    Number(i+1,p.x,p.y,29*ui,current?Color.white:Ink);
                    if(Cleared(i))
                    {
                        var corner=new Vector2(c.Bounds.xMax-7*ui,c.Bounds.y+7*ui);
                        Sprite("disc",corner.x,corner.y,21*ui,Teal);
                        Stamp("check",corner,15*ui);
                    }
                }
                return;
            }
            bool won=page==Page.Win, pause=page==Page.Pause;
            float height=Mathf.Min(232*ui,h-36);
            Panel(Box(x,y,Mathf.Min(w-18,335*ui),height),32*ui,Paper);
            float offset=height*.29f;
            if(won)
            {
                float bounce=Mathf.Clamp01((clock-pageStart)*2.3f);
                Sprite("cup",x,y-offset,(86+9*Mathf.Sin(bounce*Mathf.PI))*ui,Color.white);
                for(int i=0;i<4;i++)
                {
                    float k=1+.12f*Mathf.Sin(clock*5+i);
                    float side=i%2==0?-1:1;
                    Sprite("star",x+side*(i<2?55:72)*ui,y-offset+(i<2?-15:12)*ui,(i<2?20:13)*k*ui,Sun);
                }
            }
            else Sprite(Signs[soloSign],x,y-offset*.94f,94*ui,Color.white);
            string text=pause?"暫停":won?(completed==1023?"全部過關":"過關了"):"再試一次";
            Label(text,x,y,32*ui,Ink);
            for(int i=0;i<controls.Count;i++)
            {
                var c=controls[i];
                var p=c.Bounds.center;
                if(i==1)
                {
                    if(page==Page.Loss)
                    {
                        Shape("pill",c.Bounds,Sun);
                        Stamp("restart",p,32*ui);
                        continue;
                    }
                    Button(c);
                    string caption=pause?"繼續":battle.Level==9?"選關":"下一關";
                    Label(caption,p.x-13*ui,p.y,23*ui,Color.white);
                    Sprite(pause?"play":"next",p.x+39*ui,p.y,24*ui,Color.white);
                }
                else
                {
                    Sprite("disc",p.x,p.y,c.width,Sun);
                    Stamp(c.id==Home?"home":c.id==Menu?"menu":c.id==Restart?"restart":muted?"silent":"sound",p,30*ui);
                }
            }
        }
    }
}
