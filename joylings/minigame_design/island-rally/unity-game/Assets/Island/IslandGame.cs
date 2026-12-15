using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Island
{
    public sealed partial class IslandGame : MonoBehaviour
    {
        const string ProgressKey = "islands.stars.v1", LevelKey = "islands.next.v1", MuteKey = "islands.mute", AnimalKey = "islands.animal", ZodiacKey = "islands.zodiac";
        const int Menu = -1, Restart = -2, Pause = -3, Close = -4, Sound = -5, Next = -6, Choose = 100;
        enum Page { Home, Animals, Rooms, Waiting, Game, Levels, Pause, Win, Loss, Exit, Winner }
        Page page, returnPage;
        Battle battle;
        SeaMap map;
        float accumulator, clock, pageStart;
        int selected = -1, down = -1, aim = -1, pressed;
        bool holding, dragging, muted;
        Vector2 pointer, origin;
        int completed, soloAnimal;
        bool soloZodiac,roomZodiac;
        float w, h, density, ui, token, marker;
        bool portrait;
        Vector2 center, mapScale;
        readonly List<Control> controls = new List<Control>();
        Vector2[] spots = Array.Empty<Vector2>();
        AudioSource speaker;
        AudioClip go, win, loss, flip, tap;
        const int None = -1000;

        [Serializable]
        public class Control
        {
            public int id;
            public string label;
            public float x,y,width,height;
            public Rect Bounds => new Rect(x,y,width,height);
        }

        [Serializable]
        public class View
        {
            public int level, stars, choice, code, seat, members, animal, picked, round, winner, cooldown, cooldownMax;
            public float width,height;
            public string page, notice;
            public bool started, muted, reconnecting, zodiac;
            public List<Control> controls;
        }

#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern float IslandRatio();
        [DllImport("__Internal")] static extern void IslandView(string json);
#endif
#if UNITY_STANDALONE_WIN && !UNITY_EDITOR
        [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint state);
        const uint Continuous=0x80000000, KeepSystemAwake=1, KeepDisplayAwake=2;
        bool holdingWakeLock;
        void UpdateSleep(bool inRoom)
        {
            if(holdingWakeLock==inRoom) return;
            holdingWakeLock=inRoom;
            SetThreadExecutionState(inRoom ? Continuous|KeepSystemAwake|KeepDisplayAwake : Continuous);
        }
        void OnDestroy() => UpdateSleep(false);

        // 保留原本的產品識別以沿用單機進度。
        [DllImport("user32.dll", CharSet=CharSet.Unicode)]
        static extern bool SetWindowText(IntPtr handle,string title);
        void Start()
        {
            using var process=System.Diagnostics.Process.GetCurrentProcess();
            if(process.MainWindowHandle!=IntPtr.Zero) SetWindowText(process.MainWindowHandle,"小戰略");
        }
#endif
        void Awake()
        {
            Application.targetFrameRate = 60;
            Input.multiTouchEnabled = false;
#if UNITY_WEBGL && !UNITY_EDITOR
            WebGLInput.captureAllKeyboardInput = false;
#endif
            speaker = gameObject.AddComponent<AudioSource>();
            tap = Notes(.075f, 580);
            go = Notes(.07f, 436, 654);
            flip = Notes(.1f, 700, 920);
            win = Notes(.135f, 523, 659, 784, 1046);
            loss = Notes(.16f, 392, 330, 262);
            LoadArt();
            map = new SeaMap();
            completed = PlayerPrefs.GetInt(ProgressKey,0);
            muted = PlayerPrefs.GetInt(MuteKey,0)!=0;
            link=gameObject.AddComponent<IslandLink>();
            link.Changed=RoomChanged;
            link.Snapshot=SyncBoard;
            soloAnimal=PlayerPrefs.GetInt(AnimalKey,1);
            if(!Roster.Valid(soloAnimal)) soloAnimal=1;
            soloZodiac=Roster.IsZodiac(soloAnimal) || (soloAnimal==Roster.Dog && PlayerPrefs.GetInt(ZodiacKey,0)!=0);
            battle=new Battle(0,soloAnimal,soloZodiac);
            Show(Page.Home);
        }

        static AudioClip Notes(float seconds, params int[] hz)
        {
            const int rate = 22050;
            int n = (int)(rate*seconds);
            var samples = new float[n*hz.Length];
            for (int i=0; i<samples.Length; i++)
            {
                float t = (i%n)/(float)n;
                float phase = t*seconds*hz[i/n]*Mathf.PI*2;
                samples[i] = (Mathf.Sin(phase)+.16f*Mathf.Sin(phase*2))*Mathf.Sin(t*Mathf.PI)*(1-t)*.23f;
            }
            var clip = AudioClip.Create("Bell",samples.Length,1,rate,false);
            clip.SetData(samples,0);
            return clip;
        }

        void Play(AudioClip clip) { if (!muted) speaker.PlayOneShot(clip); }

        void Load(int level, bool save = true)
        {
            battle = new Battle(level,soloAnimal,soloZodiac);
            map.Load(battle);
            accumulator = 0;
            if (save)
            {
                PlayerPrefs.SetInt(LevelKey,level);
                PlayerPrefs.Save();
            }
            Show(Page.Game);
        }

        void Cancel()
        {
            holding = dragging = false;
            down = pressed = None;
            selected = aim = -1;
            dirty = true;
        }

        void Show(Page next)
        {
            page = next;
            pageStart = clock;
            Cancel();
            Layout();
        }

        bool unfinished => page==Page.Game && !battle.Online && battle.Started;

        static float DisplayDensity()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            float ratio=IslandRatio();
#else
            float ratio=1;
#endif
            // 極小的分割視窗保留完整操作區，畫面與觸控使用相同倍率。
            return Mathf.Min(Mathf.Max(.125f,ratio),Mathf.Max(1,Mathf.Min(Screen.width,Screen.height))/300f);
        }

        Vector2 BoardPoint(Vector2 screen)
        {
            var d=screen-center;
            return new Vector2(500+(portrait?-d.y:d.x)/mapScale.x,300+(portrait?d.x:d.y)/mapScale.y);
        }

        void FitBoard(float header)
        {
            float foot=battle.Level==0 ? 56*ui : Mathf.Min(28*ui,h*.02f);
            float area=h-header-foot;
            portrait=area>w;
            center=new Vector2(w/2,header+area/2);
            // 地圖可在兩軸分別調整，限制極端比例。數字和動物維持原來的形狀。
            float sx=(portrait?area:w)/1010, sy=(portrait?w:area)/606;
            float scale=Mathf.Min(sx,sy);
            mapScale=new Vector2(Mathf.Min(sx,scale*1.4f),Mathf.Min(sy,scale*1.4f));
            int diameter = battle.Online ? (battle.Bases.Length>=21?80:93) : (battle.Level<=2?103:battle.Level<=5?93:82);
            token=Mathf.Clamp(scale*diameter,51,104*ui);
            marker=token*1.18f;
            if (spots.Length!=battle.Bases.Length) spots=new Vector2[battle.Bases.Length];
            for (int i=0;i<spots.Length;i++)
            {
                var pos=battle.Stage.Ports[i];
                float x=(pos.X-500)*mapScale.x, y=(pos.Y-300)*mapScale.y;
                spots[i]=center+(portrait?new Vector2(y,-x):new Vector2(x,y));
                marker=Mathf.Min(marker,(spots[i].y-header)*1.48f,(header+area-spots[i].y)*1.56f);
                // 相鄰兩排要留出動物頭像的位置，點按範圍仍涵蓋地盤。
                for(int j=0;j<i;j++)
                {
                    var gap=spots[i]-spots[j];
                    float distance=gap.magnitude;
                    token=Mathf.Min(token,Mathf.Max(48,distance-1));
                    marker=Mathf.Min(marker,distance/(1.08f+.29f*Mathf.Abs(gap.y)/distance));
                }
            }
        }

        void Layout()
        {
            density=DisplayDensity();
            w=Mathf.Max(1,Screen.width)/density;
            h=Mathf.Max(1,Screen.height)/density;
            ui=Mathf.Max(1,Mathf.Min(w/880,h/640));
            float pad=Mathf.Clamp(w*.028f,10,34*ui), r=26*ui;
            float y=r+Mathf.Clamp(h*.029f,6,24*ui);
            FitBoard(y+r+11*ui);
            controls.Clear();
            dirty = true;
            if (LayoutMenu(pad,r,y)) return;
            if (page==Page.Game)
            {
                Add(Menu, "選關，第"+(battle.Level+1)+"關",pad+56*ui,y,112*ui,2*r);
                Add(Restart,"重來",w-pad-3*r-10,y,2*r,2*r);
                Add(Pause,"暫停",w-pad-r,y,2*r,2*r);
                for (int i=0;i<battle.Bases.Length;i++)
                    Add(i,"",spots[i].x,spots[i].y,token,token);
            }
            else if (page==Page.Levels)
            {
                int cols = w<465 && h>440 ? 2 : 5;
                float cell = Mathf.Clamp((w-36)/cols,53,86*ui);
                float step = Mathf.Clamp((h-120)/(10/cols),52,79*ui);
                float top = h/2-step*(10/cols-1)/2+32*ui;
                Add(Close, "返回",w/2+cols*cell/2-26*ui,top-step/2-32*ui,50*ui,50*ui);
                for (int i=0;i<10;i++)
                    Add(Choose+i, "第"+(i+1)+"關"+(Cleared(i)?"，已過關":""), w/2+(i%cols-(cols-1)*.5f)*cell,
                        top+i/cols*step, Mathf.Max(48,cell-10*ui), Mathf.Max(48,step-10*ui));
            }
            else
            {
                float row = h/2 + Mathf.Min(68*ui,h*.21f);
                bool won = page==Page.Win, paused = page==Page.Pause;
                float gap = Mathf.Min(102*ui, (w-72)*.42f);
                float mid = w/2 + (paused?0:32*ui);
                bool last = won && battle.Level==9;
                Add(last?Restart:Menu,last?"重來":"選關",mid-gap,row,52*ui,52*ui);
                Add(paused?Close:won?Next:Restart,paused?"繼續":won?(last?"選關":"下一關"):"再試一次",mid,row,136*ui,56*ui);
                if (paused) Add(Sound,muted?"開啟音效":"關閉音效",mid+gap,row,52*ui,52*ui);
                Add(Home,"主畫面",w/2-Mathf.Min(w-18,335*ui)/2+36*ui,h/2-Mathf.Min(232*ui,h-36)/2+36*ui,52*ui,52*ui);
            }
            dirty = true;
        }

        bool Cleared(int index) => (completed & (1 << index)) != 0;
        void Add(int id,string label,float x,float y,float width,float height)
        {
            controls.Add(new Control{id=id,label=label,x=x-width/2,y=y-height/2,width=width,height=height});
        }

        int Hit(Vector2 pos)
        {
            foreach(var c in controls) if (c.id < 0 || c.id >= Choose)
                if(c.Bounds.Contains(pos)) return c.id;
            if (page!=Page.Game) return None;
            int best = -1;
            float dist = token*.51f;
            for (int i=0; i<battle.Bases.Length; i++)
            {
                float d = Vector2.Distance(spots[i],pos);
                if (d<dist) { best=i; dist=d; }
            }
            if (best>=0 && dist<marker*.42f) return best;
            for (int i=0; i<battle.Bases.Length; i++)
            {
                if (battle.Bases[i].Team==0) continue;
                var face=spots[i]+new Vector2(0,-.25f)*marker;
                if (Box(face.x,face.y,marker*.90f,marker*.76f).Contains(pos)) return i;
            }
            if (best>=0) return best;
            var v=BoardPoint(pos);
            int k=map.Hit(v.x,v.y);
            return k>=0 ? k : None;
        }

        int Cooldown => battle.ReadyIn(MySeat);
        bool Available(int i) => !link.Recovering && i>=0 && i<battle.Bases.Length && battle.Bases[i].Team==MySeat &&
                                 battle.Bases[i].Count>1 && Cooldown==0;

        void Begin(Vector2 pos)
        {
            if (holding) Cancel();
            pointer = origin = pos;
            down = Hit(pos);
            holding = true;
            dragging = false;
            if (down<0 || down>=Choose) pressed=down;
            else if (selected<0 && Available(down)) { selected=down; Play(tap); dirty=true; }
        }

        void Move(Vector2 pos)
        {
            pointer = pos;
            if (!holding || down<0 || down>=Choose || selected<0) return;
            if (Vector2.Distance(origin,pos)>8) dragging=true;
            if (!dragging) return;
            var over=Hit(pos);
            aim = over>=0 && over<battle.Bases.Length && over!=selected ? over : -1;
        }

        void End(Vector2 pos)
        {
            if (!holding) return;
            Move(pos);
            holding=false;
            int target=Hit(pos), start=down;
            bool drag=dragging;
            down=pressed=None;
            dragging=false;
            aim=-1;
            if (start<0 || start>=Choose)
            {
                if (start==target && target!=None) Activate(target);
                else Cancel();
                return;
            }
            if (target<0 || (target==selected && drag)) Cancel();
            else if (target!=selected) Activate(target);
            else if (wasSelected==target) Cancel();
        }
        int wasSelected = -1;

        void Activate(int id)
        {
            if (MenuAction(id)) return;
            if (id>=Choose && id<Choose+Campaign.All.Length && page==Page.Levels)
            { Play(tap); Load(id-Choose); return; }
            switch(id)
            {
                case Menu: Play(tap); returnPage=page; Show(Page.Levels); break;
                case Pause: Play(tap); Show(Page.Pause); break;
                case Restart: Play(tap); Load(battle.Level); break;
                case Next:
                    Play(tap);
                    if (battle.Level<9) Load(battle.Level+1);
                    else { returnPage=Page.Win; Show(Page.Levels); }
                    break;
                case Close:
                    Play(tap);
                    Show(page==Page.Levels ? returnPage : Page.Game);
                    break;
                case Sound:
                    muted=!muted;
                    PlayerPrefs.SetInt(MuteKey,muted?1:0);
                    PlayerPrefs.Save();
                    Play(tap);
                    Layout();
                    break;
                default:
                    if (id<0 || id>=battle.Bases.Length || page!=Page.Game) return;
                    if (selected>=0)
                    {
                        if (battle.Online ? link.Send(selected,id) : battle.Send(1,selected,id)) Play(go);
                        Cancel();
                    }
                    else if(Available(id)) { selected=id; Play(tap); dirty=true; }
                    break;
            }
        }

        public void Click(int id)
        {
            foreach (var c in controls) if(c.id==id) { Activate(id); return; }
        }

        public void Blur()
        {
            Cancel();
            if (unfinished) Show(Page.Pause);
        }
        public void ResumeRoom() => link?.Resume();
        void OnApplicationFocus(bool focused)
        {
            if(focused) ResumeRoom();
            else if(battle!=null) Blur();
        }

        void ReadPointer()
        {
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                if (selected>=0) Cancel();
                else if(page==Page.Game) Show(battle.Online?Page.Exit:Page.Pause);
                else if(page==Page.Exit) Show(Page.Game);
                else if(page==Page.Rooms || page==Page.Waiting || page==Page.Winner || page==Page.Animals) link.Leave();
                else if(page==Page.Pause || page==Page.Levels) Activate(Close);
            }
            bool start=Input.GetMouseButtonDown(0), stop=Input.GetMouseButtonUp(0);
            Vector2 pos=Input.mousePosition;
            if (Input.touchCount>0)
            {
                var t=Input.GetTouch(0);
                if(t.phase==TouchPhase.Canceled) {Cancel(); return;}
                start=t.phase==TouchPhase.Began;
                stop=t.phase==TouchPhase.Ended;
                pos=t.position;
            }
            pos=new Vector2(pos.x,Screen.height-pos.y)/density;
            if(start) {wasSelected=selected; Begin(pos);}
            if(holding) Move(pos);
            if(stop) End(pos);
        }

        bool dirty = true;
        int publishedCooldown;
        void Update()
        {
            float elapsed = Mathf.Min(Time.unscaledDeltaTime,.2f);
            clock+=elapsed;
            if(Screen.width<1 || Screen.height<1) return;
            if(Mathf.Abs(Screen.width/density-w)>.1f || Mathf.Abs(Screen.height/density-h)>.1f ||
               !Mathf.Approximately(density,DisplayDensity()))
            {
                Cancel();
                Layout();
            }
            ReadPointer();
            if (battle.Online) UpdateRound(elapsed);
            else if (unfinished)
            {
                accumulator+=elapsed;
                while (accumulator>=1f/Battle.Hz && page==Page.Game)
                {
                    accumulator-=1f/Battle.Hz;
                    int last=battle.Revision;
                    battle.Step();
                    if (battle.Tick%4==0) dirty=true;
                    if(battle.Revision!=last)
                    {
                        map.Paint(battle);
                        dirty=true;
                        if (battle.Bases[battle.LastCapture].Team==1) Play(flip);
                    }
                    if (selected>=0 && !Available(selected)) Cancel();
                    if (battle.Result==Result.Won)
                    {
                        completed |= 1 << battle.Level;
                        PlayerPrefs.SetInt(ProgressKey,completed);
                        PlayerPrefs.SetInt(LevelKey,Mathf.Min(9,battle.Level+1));
                        PlayerPrefs.Save();
                        Play(win);
                        Show(Page.Win);
                    }
                    else if(battle.Result==Result.Lost)
                    {
                        Play(loss);
                        Show(Page.Loss);
                    }
                }
            }
            if (dirty || publishedCooldown!=Cooldown) Publish();
        }

        void Publish()
        {
            dirty=false;
            publishedCooldown=Cooldown;
#if UNITY_WEBGL && !UNITY_EDITOR
            foreach (var c in controls)
            {
                if (c.id<0 || c.id>=Choose) continue;
                var b=battle.Bases[c.id];
                c.label = Roster.Labels[battle.Animal(b.Team)]+" "+b.Count+(c.id==selected?"，已選取":"");
            }
            IslandView(JsonUtility.ToJson(new View {level=battle.Level+1,stars=completed,choice=selected,
                cooldown=publishedCooldown,cooldownMax=Battle.CooldownTicks,
                code=link.Code,seat=link.Seat,members=link.State==IslandLink.Phase.Joined?link.Match.Size:0,
                animal=page==Page.Animals?soloAnimal:link.Match?.Animal(link.Seat)??soloAnimal,
                picked=link.Match?.Picked??0,zodiac=ZodiacPage,
                round=link.Match?.Round??0, winner=battle.Online?battle.Winner:0,notice=link.Notice,
                reconnecting=link.Recovering,
                width=w,height=h,page=page.ToString(),started=battle.Started,controls=controls,muted=muted}));
#endif
        }
    }
}
