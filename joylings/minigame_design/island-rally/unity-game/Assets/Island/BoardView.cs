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
        static readonly Color Ink = new Color32(22,61,98,255);
        static readonly Color Blue = new Color32(32,110,243,255);
        static readonly Color Shadow = new Color32(19,93,142,76);
        static readonly string[] Tokens = {"base0","base1","base2","base3","base4","base5","base6","base7","base8"};
        static readonly string[] Animals = {"","animal1","animal2","animal3","animal4","animal5","animal6","animal7","animal8"};
        static readonly string[] Orbs = {"","orb1","orb2","orb3","orb4","orb5","orb6","orb7","orb8"};
        static readonly string[] Icons = {"bush","palm","stone","palm","bush","stone"};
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
            GUI.color=tint;
            GUI.DrawTextureWithTexCoords(Box(x,y,size,size*frame.height*atlas.height/(frame.width*atlas.width)), atlas,frame);
            GUI.color=Color.white;
        }
        void Panel(Rect rect, float round, Color color, bool shadow = true)
        {
            if (shadow)
            {
                var offset=rect;
                offset.y+=4*ui;
                Panel(offset,round,Shadow,false);
            }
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
            Ocean();
            if (DrawMenu()) { GUI.matrix=Matrix4x4.identity; return; }
            var old=GUI.matrix;
            // 先繞海圖中心轉向，再套用實體像素倍率。高解析度手機的觸控與地圖共用同一原點。
            GUI.matrix=old*Matrix4x4.TRS(center,Quaternion.Euler(0,0,portrait?-90:0),Vector3.one);
            GUI.DrawTexture(Box(0,0,1000*mapScale.x,600*mapScale.y),map.Land);
            GUI.matrix=old;
            Details();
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

        void Ocean()
        {
            GUI.DrawTexture(new Rect(0,0,w,h),map.Sea);
            float m=Mathf.Min(w,h);
            for(int i=0;i<52;i++)
            {
                float x=w*((71*i+7)%101)/101 + Mathf.Sin(clock*.53f+i)*5;
                float y=h*((31*i+13)%89)/89 + Mathf.Sin(clock*.8f+i)*1.8f;
                float t=.5f+.5f*Mathf.Sin(clock*1.46f+i*19);
                if(i%3==0) Sprite("wave",x,y,m*(.036f+.009f*(i%5)),White(.28f+.24f*t));
                else if (i%3==1) Sprite("spark",x,y,m*.022f*(.32f+t),White(.56f*t));
                else Panel(Box(x,y,m*.047f,3*ui),1.5f*ui,White(.24f),false);
            }
            float drift = Mathf.Sin(clock*.18f);
            Sprite("cloud",w*.02f+14*drift,h*.23f,m*.22f,White(.84f));
            Sprite("cloud",w*.979f-24*drift,h*.8f,m*.25f,White(.9f));
            float clear=(w-(portrait?600*mapScale.y:1000*mapScale.x))*.5f;
            float side=Mathf.Max(.059f*w,clear*.53f);
            if (clear>m*.102f || battle.Level<4)
            {
                Sprite("reef",side,h*.84f,m*.086f,Color.white);
                float boatY=Mathf.Max(.203f*h,82*ui+.056f*m);
                Sprite("boat",w-side+6*drift,boatY+Mathf.Sin(clock*1.7f)*2,m*.09f,Color.white);
            }
            for(int i=0;i<3;i++) Sprite("gull",w*.71f+m*i*.056f+18*drift,
                h*.90f-(i==1?m*.034f:0)+Mathf.Sin(clock*1.7f+i)*3,m*(i==1?.06f:.042f),White(.9f));
        }

        void Details()
        {
            float r=battle.Stage.Radius*scale;
            for(int i=0; i<battle.Bases.Length;i++)
            {
                var pivot=spots[i];
                for(int k=0;k<4;k++)
                {
                    float angle=(i*1.17f+k*1.57f+.34f);
                    Vector2 d=new Vector2(Mathf.Cos(angle),Mathf.Sin(angle))*r*.65f;
                    if(d.magnitude<token*.68f || (d.y<0 && Mathf.Abs(d.x)<token*.4f)) continue;
                    var p=pivot+d;
                    var local=BoardPoint(p);
                    float u=local.x,v=local.y;
                    float gap=battle.Stage.Radius*.145f;
                    if(map.Hit(u+gap,v)!=i || map.Hit(u-gap,v)!=i || map.Hit(u,v+gap)!=i || map.Hit(u,v-gap)!=i) continue;
                    float size=Mathf.Min(64*ui,r*.37f);
                    if(k<2)
                    {
                        string art=Icons[(i*3+k+Mathf.Max(0,battle.Level))%Icons.Length];
                        Stamp(art,p,art=="palm"?size:size*.72f);
                        if(art=="palm") Stamp("bush",p+new Vector2(-.29f,.28f)*size,size*.55f);
                    }
                    else
                    {
                        Sprite("disc",p.x,p.y,size*.095f,White(.6f));
                        Sprite("disc",p.x+size*.13f,p.y-size*.11f,size*.06f,White(.65f));
                        Sprite("disc",p.x+size*.16f,p.y+size*.05f,size*.054f,White(.65f));
                    }
                }
            }
        }

        void BaseIcon(int index)
        {
            var b=battle.Bases[index];
            var p=spots[index];
            float hit=Mathf.Max(0,1-(battle.Tick-b.LastHit+accumulator*Battle.Hz)/4f);
            float t=(battle.Tick-b.Changed+accumulator*Battle.Hz)/11f;
            float size=marker*(1+hit*.06f+(index==selected?.08f:0));
            if(t<1)
            {
                Sprite("ring",p.x,p.y,size*(.85f+t*.92f),White(1-t));
                for(int j=0;j<7;j++)
                {
                    float a=j*2*Mathf.PI/7;
                    var q=p+new Vector2(Mathf.Sin(a),Mathf.Cos(a))*size*(.44f+t*.45f);
                    Sprite("spark",q.x,q.y,size*.23f,White(1-t));
                }
            }
            if(selected==index || aim==index)
            {
                Sprite("ring",p.x,p.y,marker*(1.25f+.045f*Mathf.Sin(clock*8)),Color.white);
                Sprite("ring",p.x,p.y,marker*1.15f,Ink);
            }
            Stamp(Tokens[b.Team],p,size);
            if(b.Team!=0)
            {
                float bob=Mathf.Sin(clock*2.8f+index)*.016f;
                Sprite(Animals[b.Team],p.x,p.y-size*(.576f+bob),size*.714f,Color.white);
            }
            float digits=Mathf.Min(marker*.60f,Mathf.Max(23,size*.40f));
            Number(b.Count,p.x,p.y-size*.043f,digits,b.Team==0?Ink:Color.white);
        }

        void Flight(Wave wave)
        {
            var a=spots[wave.From];
            var d=spots[wave.To]-a;
            var side=new Vector2(-d.y,d.x).normalized;
            float size=token*.177f;
            for (int i=wave.Arrived;i<wave.Size;i++)
            {
                float ticks=battle.Tick+accumulator*Battle.Hz-wave.Start-wave.Offset(i);
                if(ticks<0) break;
                float t=Mathf.Clamp01(ticks/wave.Travel);
                float wiggle=.14f*Mathf.Sin(i*4.1f+t*8);
                float lane=((i%3)-1+wiggle)*size*.88f;
                float curve=Mathf.Sin(t*Mathf.PI)*Mathf.Min(d.magnitude*.16f, token*.81f);
                var p=a+d*t+side*(lane+curve);
                Stamp(Orbs[wave.Team],p,size);
            }
        }

        void CooldownBar(float x,float y,float width)
        {
            int ticks=Cooldown;
            float fill=ticks==0 ? 1 : Mathf.Clamp(1-(ticks-accumulator*Battle.Hz)/Battle.CooldownTicks,0,.98f);
            float height=7*ui;
            Panel(Box(x,y,width,height),height/2,new Color32(182,210,227,255),false);
            if(fill<=0) return;
            var bar=Box(x-width*(1-fill)/2,y,width*fill,height);
            Panel(bar,Mathf.Min(height,bar.width)/2,ticks==0?Teal:(Color)new Color32(249,148,28,255),false);
        }

        void Header()
        {
            foreach(var c in controls)
            {
                if(c.id>=0) break;
                Button(c);
                var p=c.Bounds.center;
                if (c.id!=Menu) Stamp(c.id==Pause?"pause":"restart",p,27*ui);
                else
                {
                    CooldownBar(p.x,p.y+14*ui,100*ui);
                    p.y-=5*ui;
                    Sprite("menu",p.x-46*ui,p.y,26*ui,Color.white);
                    Sprite("第",p.x-13*ui,p.y,26*ui,Ink);
                    Number(battle.Level+1,p.x+17*ui,p.y,battle.Level==9?25*ui:29*ui,Blue);
                    Sprite("關",p.x+48*ui,p.y,26*ui,Ink);
                }
            }
        }

        void Button(Control c, bool primary=false)
        {
            var r=c.Bounds;
            if(pressed==c.id) r.y+=3*ui;
            Panel(r,r.height/2,primary?Blue:Color.white,pressed!=c.id);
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
                Sprite("disc",p.x,p.y,token*.124f,new Color(.12f,.39f,.87f,alpha));
                Sprite("disc",p.x,p.y,token*.075f,White(alpha));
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
            Panel(Box(w/2,mid,212*ui,44*ui),22*ui,White(.92f),false);
            Label("從小貓拖到別區",w/2,mid,22*ui,Ink);
        }

        void Overlay()
        {
            Panel(new Rect(0,0,w,h),0,new Color(.035f,.16f,.285f,.40f),false);
            float x=w/2, y=h/2;
            if(page==Page.Levels)
            {
                var first=controls[1].Bounds;
                float top=controls[0].Bounds.center.y;
                float bottom=controls[controls.Count-1].Bounds.yMax;
                float margin=Mathf.Min(20*ui,first.xMin-5);
                Panel(new Rect(first.xMin-margin,top-36*ui,w-2*(first.xMin-margin),bottom-top+36*ui+margin),26*ui,White(.98f));
                Label("選關",x,top,30*ui,Ink);
                Stamp("close",controls[0].Bounds.center,26*ui);
                for(int i=0;i<10;i++)
                {
                    var c=controls[i+1];
                    bool current=battle.Level==i;
                    var color=current?Blue:(Color)(Cleared(i)?new Color32(192,243,224,255):new Color32(222,240,251,255));
                    Panel(c.Bounds,16*ui,color,false);
                    var p=c.Bounds.center;
                    Number(i+1,p.x,p.y,29*ui,current?Color.white:Ink);
                    if(Cleared(i))
                    {
                        var corner=new Vector2(c.Bounds.xMax-7*ui,c.Bounds.y+7*ui);
                        Sprite("disc",corner.x,corner.y,21*ui,new Color32(25,174,124,255));
                        Stamp("check",corner,15*ui);
                    }
                }
                return;
            }
            bool won=page==Page.Win, pause=page==Page.Pause;
            float height=Mathf.Min(232*ui,h-36);
            Panel(Box(x,y,Mathf.Min(w-18,335*ui),height),32*ui,White(.98f));
            float offset=height*.29f;
            if(won)
            {
                float bounce=Mathf.Clamp01((clock-pageStart)*2.3f);
                Sprite("cup",x,y-offset,(86+9*Mathf.Sin(bounce*Mathf.PI))*ui,Color.white);
                for(int i=0;i<6;i++)
                {
                    float k=1+.12f*Mathf.Sin(clock*5+i);
                    Sprite("star",x+(i%2==0?-1:1)*(56+i/2*24)*ui,y-offset+Mathf.Cos(i*2.5f)*22*ui,(24-2*i)*k*ui,new Color32(255,187,23,255));
                }
            }
            else if (pause) Sprite("pause",x,y-offset*.9f,52*ui,Color.white);
            else Sprite(Animals[1],x,y-offset,71*ui,Color.white);
            string text=pause?"暫停":won?(completed==1023?"全部過關":"過關了"):"再試一次";
            Label(text,x,y,32*ui,Ink);
            for(int i=0;i<controls.Count;i++)
            {
                var c=controls[i];
                var p=c.Bounds.center;
                if(i==1)
                {
                    Button(c,true);
                    if(page==Page.Loss) { Stamp("restart",p,32*ui); continue; }
                    string caption=pause?"繼續":battle.Level==9?"選關":"下一關";
                    Label(caption,p.x-13*ui,p.y,23*ui,Color.white);
                    Sprite(pause?"play":"next",p.x+39*ui,p.y,24*ui,Color.white);
                }
                else
                {
                    Panel(c.Bounds,28*ui,new Color32(219,240,253,255),false);
                    Stamp(c.id==Home?"home":c.id==Menu?"menu":c.id==Restart?"restart":muted?"silent":"sound",p,30*ui);
                }
            }
        }
    }
}
