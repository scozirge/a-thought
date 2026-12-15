using UnityEngine;

namespace Island
{
    public sealed partial class IslandGame
    {
        const int Home=-7, Solo=-8, Online=-9, Create=-10, BeginRound=-11, Leave=-12, Confirm=-13,
            Rematch=-14, More=-15, Join=1000;
        IslandLink link;
        int listPage;
        int MySeat => battle.Online ? link.Seat : 1;
        static readonly Color Teal = new Color32(0,135,124,255);
        static readonly Color Pale = new Color32(220,242,252,255);
        static readonly Color Coral = new Color32(222,68,76,255);
        bool Wide => (h<430 && w>h*1.2f) || w>h*1.95f;
        float Banner => Wide ? Mathf.Min(w/700,h/300,1.6f*ui) :
            Mathf.Min(w/342,h/436,(h-140)/260,1.4f*ui);
        float HomeOffset => Mathf.Min(w*.24f,178*Banner);
        float HomeButtonHeight => Mathf.Max(50,64*Banner);
        float CardWidth => Mathf.Min(394*ui,w-18);
        float CardHeight => Mathf.Min(393*ui,h-18);
        float Row => Mathf.Min(68*ui,CardHeight/5.24f);

        void RoomChanged()
        {
            if (link.State==IslandLink.Phase.Off)
            {
                Show(Page.Home);
                return;
            }
            if (link.State!=IslandLink.Phase.Joined)
            {
                if(link.State==IslandLink.Phase.Searching) listPage=0;
                Show(Page.Rooms);
                return;
            }
            if (link.Match.Waiting)
            {
                Show(Page.Waiting);
                return;
            }
            if (battle!=link.Match.Game)
            {
                battle=link.Match.Game;
                accumulator=0;
                map.Load(battle);
                Show(Page.Game);
                Play(go);
            }
            if(link.Match.Finished && page!=Page.Winner)
            {
                Show(Page.Winner);
                Play(battle.Winner==MySeat?win:loss);
            }
            else SyncBoard();
        }

        void SyncBoard()
        {
            if(link.Match==null || link.Match.Game!=battle) return;
            if (!link.Host) accumulator=0;
            if (selected>=0 && !Available(selected)) Cancel();
            map.Paint(battle);
            dirty=true;
        }

        void UpdateRound(float elapsed)
        {
            if(link.State!=IslandLink.Phase.Joined || link.Match.Game!=battle || link.Match.Finished) return;
            if(!link.Host)
            {
                accumulator=Mathf.Min(.16f,accumulator+elapsed);
                return;
            }
            accumulator+=elapsed;
            while (accumulator>=1f/Battle.Hz && !link.Match.Finished)
            {
                accumulator-=1f/Battle.Hz;
                int rev=battle.Revision;
                battle.Step();
                if(battle.Tick%4==0) dirty=true;
                if(battle.Revision!=rev)
                {
                    SyncBoard();
                    if(battle.Bases[battle.LastCapture].Team==MySeat) Play(flip);
                }
            }
            if(link.Match.Finished) { link.Broadcast(); RoomChanged(); }
        }

        bool MenuAction(int id)
        {
            if(id>=Join && page==Page.Rooms)
            {
                Play(tap);
                link.JoinRoom(id);
                return true;
            }
            if(id>Home || id<More) return false;
            Play(tap);
            switch (id)
            {
                case Home: link.Leave(); break;
                case Solo: Load(Mathf.Clamp(PlayerPrefs.GetInt(LevelKey,0),0,Campaign.All.Length-1),false); break;
                case Online: link.Browse(); break;
                case Create: link.CreateRoom(); break;
                case BeginRound: link.StartRound(); break;
                case Leave: Show(Page.Exit); break;
                case Confirm: link.Leave(); break;
                case Rematch: link.Rematch(); break;
                case More: listPage=(listPage+1)%((link.Rooms.Length+2)/3); Layout(); break;
            }
            return true;
        }

        bool LayoutMenu(float pad,float radius,float top)
        {
            float x=w/2,y=h/2;
            if(page==Page.Home)
            {
                float s=Banner, bw=Mathf.Min(237*Mathf.Max(s,.86f),w-40), bh=HomeButtonHeight;
                if(Wide) { x+=HomeOffset; bw=Mathf.Min(bw,w*.428f); }
                else y+=130*s;
                Add(Solo,"單機",x,y-bh*.62f,bw,bh);
                Add(Online,"連線",x,y+bh*.62f,bw,bh);
                return true;
            }
            if(page==Page.Rooms || page==Page.Waiting)
            {
                float bh=Row, topY=y-CardHeight/2+bh*.60f;
                float last=y+CardHeight/2-bh*.64f;
                Add(Home,page==Page.Waiting?(link.Host?"關閉房間":"離開房間"):"主畫面",x-CardWidth/2+bh*.64f,topY,52*ui,52*ui);
                if(page==Page.Waiting)
                {
                    if(link.Host && link.Match.Size>=2) Add(BeginRound,"開始",x,last,CardWidth*.63f,bh*.9f);
                    return true;
                }
                if(link.State==IslandLink.Phase.Rooms)
                {
                    listPage=Mathf.Min(listPage,Mathf.Max(0,(link.Rooms.Length-1)/3));
                    Add(Create,"開房",x,topY+bh,CardWidth*.74f,bh*.9f);
                    if(link.Rooms.Length>3) Add(More,"更多房間",x+CardWidth/2-bh*.64f,topY,52*ui,52*ui);
                    for(int i=0;i<3 && listPage*3+i<link.Rooms.Length;i++)
                    {
                        int code=link.Rooms[listPage*3+i];
                        Add(code,"加入 "+code,x,last-(2-i)*bh,CardWidth*.74f,bh*.9f);
                    }
                }
                if(link.State==IslandLink.Phase.Error) Add(Online,"再試一次",x,last,CardWidth*.68f,bh*.9f);
                return true;
            }
            if(!battle.Online) return false;
            if(page==Page.Game)
            {
                Add(Leave,link.Host?"關閉房間":"離開房間",w-pad-radius,top,2*radius,2*radius);
                for(int i=0;i<battle.Bases.Length;i++) Add(i,"",spots[i].x,spots[i].y,token,token);
                return true;
            }
            float row=y+65*ui;
            bool ask=page==Page.Exit;
            bool pair=ask||link.Host;
            Add(Confirm,link.Host?"關閉房間":"離開房間",pair?x-73*ui:x,row,119*ui,54*ui);
            if(pair) Add(ask?Close:Rematch,ask?"繼續":"回房間",x+66*ui,row,135*ui,54*ui);
            return true;
        }

        void Pill(Control c,string label,Color color,string icon=null)
        {
            Rect b=c.Bounds;
            if(pressed==c.id) b.y+=3*ui;
            Panel(b,b.height/2,color,pressed!=c.id);
            var p=b.center;
            float size=b.height*.43f;
            if(icon!=null)
            {
                Sprite(icon,p.x-size*1.48f,p.y,size*1.2f,Color.white);
                p.x+=size*.68f;
            }
            Label(label,p.x,p.y,size,Color.white);
        }

        void DrawHome()
        {
            float s=Banner,x=w/2-(Wide?HomeOffset:0);
            float y=h/2+(Wide?62*s:60*s-1.12f*HomeButtonHeight);
            Sprite("islet",x,y,330*s,Color.white);
            Sprite("palm",x-112*s,y-47*s,101*s,Color.white);
            Sprite("palm",x+118*s,y-38*s,81*s,Color.white);
            Sprite("bush",x+113*s,y+1*s,68*s,Color.white);
            Sprite("stone",x-112*s,y+9*s,45*s,Color.white);
            for(int i=0;i<3;i++)
            {
                int animal=i==0?3:i==1?2:1;
                float bob=2*Mathf.Sin(2.7f*clock+i*2);
                Sprite(Animals[animal],x+(i==0?-84:i==1?84:0)*s,y+(bob-(i==2?42:31))*s,(i==2?124:89)*s,Color.white);
            }
            float title=y-151*s;
            Label("小戰略",x,title+5*s,64*s,new Color32(12,112,169,255));
            for(int i=0;i<10;i++) Label("小戰略",x+Mathf.Cos(i*.6283f)*3.9f*s,title+Mathf.Sin(i*.6283f)*3.9f*s,64*s,Color.white);
            Label("小戰略",x,title,64*s,Ink);
            Sprite("star",x-115*s,title-12*s,21*s,new Color32(255,215,75,255));
            Sprite("star",x+114*s,title+6*s,23*s,new Color32(255,215,75,255));
            Pill(controls[0],"單機",Blue,"solo");
            Pill(controls[1],"連線",Teal,"group");
        }

        void Code(int code,float x,float y,float size)
        {
            for(int i=3;i>=0;i--,code/=10) Sprite(Digits[code%10],x+(i-1.5f)*size*.66f,y,size*.76f,Ink);
        }

        bool DrawMenu()
        {
            if(page==Page.Home) { DrawHome(); return true; }
            if(page!=Page.Rooms && page!=Page.Waiting) return false;
            float x=w/2,y=h/2,bh=Row;
            Panel(Box(x,y,CardWidth,CardHeight),32*ui,White(.98f));
            var back=controls[0].Bounds.center;
            Stamp("home",back,29*ui);
            if(page==Page.Waiting)
            {
                Label("房號",x-39*ui,back.y,21*ui,Ink);
                Code(link.Code,x+31*ui,back.y,31*ui);
                float dx=CardWidth*.22f,dy=(CardHeight-bh*2.5f)/2;
                for(int i=0;i<Match.Capacity;i++)
                {
                    float cx=x+dx*(i%4-1.5f),cy=y+dy*(i/4-.5f)-.08f*bh;
                    float size=Mathf.Min(dx*.94f,dy*.91f);
                    bool me=i+1==link.Seat;
                    Sprite("disc",cx,cy,size,me?Blue:Pale);
                    if(link.Match.Present(i+1))
                    {
                        Sprite(Animals[i+1],cx,cy-size*.045f,size*.97f,Color.white);
                        if(i==0) Sprite("star",cx+size*.37f,cy-size*.34f,size*.36f,new Color32(255,177,28,255));
                        if(me)
                        {
                            Panel(Box(cx,cy+size*.414f,39*ui,24*ui),12*ui,Blue,false);
                            Label("你",cx,cy+size*.414f,19*ui,Color.white);
                        }
                    }
                }
                if(controls.Count==2) Pill(controls[1],"開始",Blue,"play");
                else Label(link.Host?"等人加入":"等房主開始",x,y+CardHeight/2-bh*.64f,23*ui,Ink);
                return true;
            }
            Label("連線",x,back.y,29*ui,Ink);
            if(link.State!=IslandLink.Phase.Rooms)
            {
                bool error=link.State==IslandLink.Phase.Error;
                Sprite(Animals[2],x,y-31*ui+4*Mathf.Sin(clock*3),79*ui,Color.white);
                Label(error?link.Notice:"連線中",x,y+34*ui,23*ui,Ink);
                if(error) Pill(controls[1],"再試一次",Blue);
                return true;
            }
            Pill(controls[1],"開房",Teal,"group");
            if(link.Rooms.Length==0)
            {
                Sprite(Animals[1],x,y+bh*.48f,1.28f*bh,Color.white);
                Label("等人開房",x,y+bh*1.51f,22*ui,Ink);
            }
            for(int i=2;i<controls.Count;i++)
            {
                var c=controls[i];
                var p=c.Bounds.center;
                if(c.id==More)
                {
                    Button(c,true);
                    Stamp("next",p,29*ui);
                    continue;
                }
                Panel(c.Bounds,bh/2,Pale,false);
                Code(c.id,p.x-43*ui,p.y,bh*.46f);
                Label("加入",p.x+56*ui,p.y,22*ui,Blue);
            }
            return true;
        }

        void MatchHeader()
        {
            var leave=controls[0];
            var p=leave.Bounds.center;
            Button(leave);
            Stamp("close",p,26*ui);
            bool alive=false;
            foreach(var b in battle.Bases) if(b.Team==MySeat) { alive=true; break; }
            if(!alive) foreach(var wave in battle.Waves) if(wave.Team==MySeat) { alive=true; break; }
            float left=w-leave.Bounds.xMax;
            Panel(new Rect(left,leave.y,122*ui,leave.height),26*ui,Color.white);
            Sprite(Animals[MySeat],left+28*ui,p.y-6*ui,40*ui,Color.white);
            Label(alive?"你":"觀戰",left+80*ui,p.y-5*ui,22*ui,Ink);
            if(alive) CooldownBar(left+61*ui,p.y+14*ui,84*ui);
        }

        void RoundDialog()
        {
            Panel(new Rect(0,0,w,h),0,new Color(.035f,.16f,.285f,.40f),false);
            float x=w/2,y=h/2;
            Panel(Box(x,y,Mathf.Min(w-16,333*ui),232*ui),32*ui,White(.98f));
            bool ask=page==Page.Exit;
            int animal=ask?MySeat:battle.Winner;
            if(animal>0) Sprite(Animals[animal],x,y-63*ui,92*ui,Color.white);
            if(!ask && animal>0) Sprite("cup",x+53*ui,y-48*ui,49*ui,Color.white);
            Label(ask?(link.Host?"關閉房間嗎":"離開房間嗎"):animal==0?"平手":"贏了",x,y+2*ui,26*ui,Ink);
            Pill(controls[0],"離開",ask?Coral:Teal);
            if(controls.Count>1) Pill(controls[1],ask?"繼續":"回房間",Blue);
        }
    }
}
