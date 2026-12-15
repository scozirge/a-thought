using UnityEngine;

namespace Island
{
    public sealed partial class IslandGame
    {
        const int Home=-7, Solo=-8, Online=-9, Create=-10, BeginRound=-11, Leave=-12, Confirm=-13,
            Rematch=-14, More=-15, StartSolo=-16, FriendsTab=-17, ZodiacTab=-18, PickAnimal=200, Join=1000;
        IslandLink link;
        int listPage;
        int MySeat => battle.Online ? link.Seat : 1;
        // 橫螢幕將合照排在左邊，直螢幕依序排列標題、合照、兩個按鈕。
        bool Wide => w>=h*1.15f;
        float Banner => Wide ? Mathf.Min(w/744,h/404) : Mathf.Min(w/350,h/640,(h-132)/411);
        float HomeButtonHeight => Mathf.Max(50,68*Banner);
        float HomeTop => (h-411*Banner-2.25f*HomeButtonHeight)/2;
        bool Picker => page==Page.Animals || page==Page.Waiting;
        float CardWidth => Mathf.Min((Picker?540:394)*ui,w-18);
        float CardHeight => Picker?Mathf.Min(548*ui,h-8):Mathf.Min(393*ui,h-18);
        float Row => Picker?Mathf.Clamp(CardHeight/7.5f,48,70*ui):Mathf.Min(68*ui,CardHeight/5.24f);
        bool ZodiacPage => page==Page.Animals ? soloZodiac : roomZodiac;
        int[] VisibleAnimals => ZodiacPage ? Roster.Zodiac : Roster.Animals;
        int lastFriend=1, lastSign=9;

        void RoomChanged()
        {
#if UNITY_STANDALONE_WIN && !UNITY_EDITOR
            UpdateSleep(link.State==IslandLink.Phase.Joined);
#endif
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
                // 別人選角時保留手指正在按住的格子，放開時仍會重新檢查它是否可選。
                if(page==Page.Waiting) Layout();
                else Show(Page.Waiting);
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
            if(link.State!=IslandLink.Phase.Joined || link.Recovering || link.Match.Game!=battle || link.Match.Finished) return;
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
            if(Picker && (id==FriendsTab || id==ZodiacTab))
            {
                Play(tap);
                bool zodiac=id==ZodiacTab;
                if(page==Page.Animals)
                {
                    if(soloZodiac) lastSign=soloAnimal;
                    else lastFriend=soloAnimal;
                    soloZodiac=zodiac;
                    soloAnimal=zodiac?lastSign:lastFriend;
                }
                else roomZodiac=zodiac;
                Layout();
                return true;
            }
            if(Picker && id>PickAnimal && id<=PickAnimal+Roster.Count)
            {
                int animal=id-PickAnimal;
                Play(tap);
                if(page==Page.Animals) { soloAnimal=animal; dirty=true; }
                else link.PickAnimal(link.Match.Animal(link.Seat)==animal?0:animal);
                return true;
            }
            if(id>Home || id<StartSolo) return false;
            Play(tap);
            switch (id)
            {
                case Home: link.Leave(); break;
                case Solo: Show(Page.Animals); break;
                case StartSolo:
                    PlayerPrefs.SetInt(AnimalKey,soloAnimal);
                    PlayerPrefs.SetInt(ZodiacKey,soloZodiac?1:0);
                    PlayerPrefs.Save();
                    Load(Mathf.Clamp(PlayerPrefs.GetInt(LevelKey,0),0,Campaign.All.Length-1),false);
                    break;
                case Online: roomZodiac=false; link.Browse(); break;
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
                float s=Banner,bh=HomeButtonHeight;
                float bw=Mathf.Min(Mathf.Max(182,270*s),w*(Wide?.43f:.9f));
                if(Wide) x+=188*s;
                y=Wide ? h/2+bh*.35f : HomeTop+411*s+bh/2;
                Add(Solo,"單機",x,y,bw,bh);
                Add(Online,"連線",x,y+bh*1.25f,bw,bh);
                return true;
            }
            if(Picker)
            {
                bool solo=page==Page.Animals;
                float topY=y-CardHeight/2+Row/2;
                float tabs=Mathf.Min(CardWidth-8,275*ui);
                Add(Home,solo?"主畫面":link.Host?"關閉房間":"離開房間",x-CardWidth/2+Row*.57f,topY,Row,Row);
                Add(FriendsTab,"動物",x-tabs*.30f,topY+Row,tabs*.40f,Row);
                Add(ZodiacTab,"十二生肖",x+tabs*.20f,topY+Row,tabs*.60f,Row);
                for(int i=0;i<VisibleAnimals.Length;i++)
                {
                    int animal=VisibleAnimals[i];
                    int owner=solo?0:link.Match.Owner(animal);
                    if(!solo && (link.Recovering || (owner!=0 && owner!=link.Seat))) continue;
                    var b=AnimalBox(i);
                    Add(PickAnimal+animal,"選"+Roster.Labels[animal],b.center.x,b.center.y,b.width,b.height);
                }
                if(solo || link.CanStart)
                    Add(solo?StartSolo:BeginRound,"開始",x,y+CardHeight/2-Row/2,Mathf.Min(285*ui,CardWidth*.72f),Row);
                return true;
            }
            if(page==Page.Rooms)
            {
                float bh=Row, topY=y-CardHeight/2+bh*.60f;
                float last=y+CardHeight/2-bh*.64f;
                Add(Home,"主畫面",x-CardWidth/2+bh*.64f,topY,52*ui,52*ui);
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
            Shape("pill",b,color);
            var p=b.center;
            float size=Mathf.Min(b.height*.45f,b.width/(label.Length+(icon==null?1:2.5f)));
            Color text=color==Ink ? Color.white : Ink;
            if(icon!=null)
            {
                Sprite(icon,p.x-size*1.51f,p.y,size*1.2f,text);
                p.x+=size*.68f;
            }
            Label(label,p.x,p.y,size,text);
        }

        void DrawHome()
        {
            float s=Banner;
            if(Wide)
            {
                Sprite("grove",w/2-161*s,h/2,344*s,Color.white);
                Sprite("title",w/2+188*s,h/2-1.32f*HomeButtonHeight,282*s,Color.white);
            }
            else
            {
                Sprite("title",w/2,HomeTop+60*s,280*s,Color.white);
                Sprite("grove",w/2,HomeTop+252*s,298*s,Color.white);
            }
            Pill(controls[0],"單機",Ink,"solo");
            Pill(controls[1],"連線",Sun,"group");
        }

        void Code(int code,float x,float y,float size)
        {
            for(int i=3;i>=0;i--,code/=10) Sprite(Digits[code%10],x+(i-1.5f)*size*.66f,y,size*.76f,Ink);
        }

        void WaitingDots(string message,float x,float y,float size)
        {
            Label(message,x-size*.62f,y,size,Ink);
            for(int i=0;i<3;i++)
            {
                float t=.5f+.5f*Mathf.Sin(clock*5-i*1.1f);
                Sprite("disc",x+size*(message.Length*.5f-.29f+i*.42f),y+size*(.15f-t*.22f),
                    size*(.22f+.08f*t),Teal);
            }
        }

        // 直向依生肖順序排四欄，短橫向改成六欄。動物組第二列的兩隻置中。
        Rect AnimalBox(int index)
        {
            int cols=ZodiacPage?(CardWidth>=394*ui && CardHeight<475*ui?6:4):3;
            int rows=(VisibleAnimals.Length+cols-1)/cols;
            int row=index/cols, count=Mathf.Min(cols,VisibleAnimals.Length-row*cols);
            float dy=(CardHeight-3*Row)/rows;
            float dx=Mathf.Min(CardWidth/cols,dy*1.35f);
            float size=Mathf.Max(48,Mathf.Min(dx*.94f,dy*.88f));
            return Box(w/2+dx*(index%cols-(count-1)/2f),h/2+Row/2+dy*(row-(rows-1)/2f)-dy*.035f,size,size);
        }

        void DrawTab(Control tab,string label,bool active,int other)
        {
            var b=tab.Bounds;
            b.height*=.89f;
            b.y+=tab.height*.055f;
            Shape("pill",b,active?Ink:Pale);
            float size=Mathf.Min(22*ui,b.height*.48f);
            var p=b.center;
            // 連線時切換分頁只瀏覽清單，原本的選擇會留在另一頁的頁籤上。
            if(!active && other!=0)
            {
                Sprite(Animals[other],p.x-size*label.Length*.5f,p.y,size*1.35f,Color.white);
                p.x+=size*.73f;
            }
            Label(label,p.x,p.y,size,active?Color.white:Ink);
        }

        void DrawPicker(float top)
        {
            bool solo=page==Page.Animals;
            float x=w/2;
            if(solo) Label("選動物",x,top,30*ui,Ink);
            else
            {
                Label("房號",x-52*ui,top,20*ui,Ink);
                Code(link.Code,x+14*ui,top,30*ui);
                float countX=x+CardWidth/2-40*ui;
                Shape("pill",Box(countX,top,78*ui,37*ui),Ink);
                Sprite("group",countX-22*ui,top,21*ui,Color.white);
                Number(link.Match.Picked,countX-2*ui,top,21*ui,Color.white);
                Sprite("slash",countX+11*ui,top,9*ui,Color.white);
                Number(link.Match.Size,countX+24*ui,top,21*ui,Color.white);
            }
            int other=solo?0:link.Match.Animal(link.Seat);
            if(System.Array.IndexOf(VisibleAnimals,other)>=0) other=0;
            DrawTab(controls[1],"動物",!ZodiacPage,other);
            DrawTab(controls[2],"十二生肖",ZodiacPage,other);
            for(int i=0;i<VisibleAnimals.Length;i++)
            {
                int animal=VisibleAnimals[i];
                var b=AnimalBox(i);
                float cx=b.center.x,cy=b.center.y,size=Mathf.Min(b.width,Mathf.Max(42,b.width*1.22f-15*ui));
                int owner=solo?0:link.Match.Owner(animal);
                bool me=solo ? animal==soloAnimal : owner==link.Seat;
                bool locked=owner!=0 && !me;
                if(me) Sprite("ring",cx,cy,size*1.13f,Ink);
                Sprite("disc",cx,cy,size,SeaMap.Team(animal));
                float alpha=owner>0 && link.Away(owner)?.35f:locked?.64f:1;
                Sprite(Animals[animal],cx,cy-size*.035f,size*(pressed==PickAnimal+animal?.78f:.88f),White(alpha));
                if(owner==1) Sprite("star",cx+size*.36f,cy-size*.38f,size*.34f,Orange);
                if(me)
                {
                    float tag=Mathf.Min(25*ui,size*.44f);
                    Shape("pill",Box(cx,cy+size*.41f,tag*1.50f,tag),Ink);
                    Label("你",cx,cy+size*.41f,Mathf.Min(19*ui,tag*.82f),Color.white);
                }
                else if(locked)
                {
                    var corner=new Vector2(cx+size*.32f,cy+size*.32f);
                    Sprite("disc",corner.x,corner.y,25*ui,Ink);
                    Stamp("check",corner,16*ui);
                }
            }
            if(solo || link.CanStart) Pill(controls[controls.Count-1],"開始",Ink,"play");
            else
            {
                float bottom=h/2+CardHeight/2-Row*.5f;
                if(link.Recovering) WaitingDots("連線中",x,bottom,22*ui);
                else if(link.Match.Animal(link.Seat)==0) Label("選動物",x,bottom,25*ui,Ink);
                else WaitingDots(link.Match.Size<2?"等人加入":link.Match.Picked<link.Match.Size?"等大家選好":
                    link.Host?"連線中":"等房主開始",x,bottom,22*ui);
            }
        }

        bool DrawMenu()
        {
            if(page==Page.Home) { DrawHome(); return true; }
            if(page!=Page.Rooms && !Picker) return false;
            float x=w/2,y=h/2,bh=Row;
            var back=controls[0].Bounds.center;
            Stamp("home",back,29*ui);
            if(Picker) { DrawPicker(back.y); return true; }
            Label("連線",x,back.y,29*ui,Ink);
            if(link.State!=IslandLink.Phase.Rooms)
            {
                bool error=link.State==IslandLink.Phase.Error;
                Sprite(Animals[2],x,y-31*ui+4*Mathf.Sin(clock*3),79*ui,Color.white);
                if(error) Label(link.Notice,x,y+34*ui,23*ui,Ink);
                else WaitingDots("連線中",x,y+34*ui,23*ui);
                if(error) Pill(controls[1],"再試一次",Ink);
                return true;
            }
            Pill(controls[1],"開房",Sun,"group");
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
                    Button(c);
                    Stamp("next",p,29*ui);
                    continue;
                }
                Shape("pill",c.Bounds,Pale);
                Code(c.id,p.x-c.width*.19f,p.y,bh*.46f);
                float joinX=p.x+c.width*.29f;
                Shape("pill",Box(joinX,p.y,c.width*.37f,c.height-7*ui),Ink);
                Label("加入",joinX,p.y,20*ui,Color.white);
            }
            return true;
        }

        void MatchHeader()
        {
            var leave=controls[0];
            var p=leave.Bounds.center;
            Stamp("close",p,26*ui);
            bool alive=false;
            foreach(var b in battle.Bases) if(b.Team==MySeat) { alive=true; break; }
            if(!alive) foreach(var wave in battle.Waves) if(wave.Team==MySeat) { alive=true; break; }
            float left=w-leave.Bounds.xMax;
            if(link.Recovering)
            {
                Sprite(Animals[battle.Animal(MySeat)],left+29*ui,p.y,55*ui,Color.white);
                WaitingDots("連線中",left+99*ui,p.y,21*ui);
                return;
            }
            Sprite(Animals[battle.Animal(MySeat)],left+29*ui,p.y,60*ui,Color.white);
            Label(alive?"你":"觀戰",left+(alive?80:94)*ui,p.y,23*ui,Ink);
            if(alive) CooldownClock(p.y);
        }

        void RoundDialog()
        {
            Panel(new Rect(0,0,w,h),0,Veil);
            float x=w/2,y=h/2;
            Panel(Box(x,y,Mathf.Min(w-16,333*ui),232*ui),32*ui,Paper);
            bool ask=page==Page.Exit;
            int animal=battle.Animal(ask?MySeat:battle.Winner);
            if(animal>0) Sprite(Animals[animal],x-(ask?0:14)*ui,y-63*ui,92*ui,Color.white);
            if(!ask && animal>0) Sprite("cup",x+49*ui,y-48*ui,49*ui,Color.white);
            Label(ask?(link.Host?"關閉房間嗎":"離開房間嗎"):animal==0?"平手":"贏了",x,y+2*ui,26*ui,Ink);
            Pill(controls[0],"離開",ask?Peach:Sun);
            if(controls.Count>1) Pill(controls[1],ask?"繼續":"回房間",Ink);
        }
    }
}
