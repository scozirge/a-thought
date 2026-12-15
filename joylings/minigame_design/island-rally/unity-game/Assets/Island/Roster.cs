using System;

namespace Island
{
    public static class Roster
    {
        public static readonly string[] Labels={
            "空地","牡羊座","金牛座","雙子座","巨蟹座","獅子座","處女座",
            "天秤座","天蠍座","射手座","摩羯座","水瓶座","雙魚座"
        };
        public static int Count => Labels.Length-1;
        public static bool Valid(int sign) => sign>0 && sign<=Count;

        // 依近似色分組。單機每關輪換對手，優先從不同色系出場。
        static readonly byte[,] Colors={
            {1,4,8}, {11,2,7}, {5,10,9}, {3,6,12}
        };
        public static byte[] Solo(int sign,int level)
        {
            if(!Valid(sign)) throw new ArgumentOutOfRangeException(nameof(sign));
            int group=0;
            for(int i=0;i<Colors.GetLength(0);i++)
                for(int j=0;j<Colors.GetLength(1);j++)
                    if(Colors[i,j]==sign) group=i;
            var choices=new byte[Campaign.All[level].Factions+1];
            choices[1]=(byte)sign;
            for(int team=2;team<choices.Length;team++)
                choices[team]=Colors[(group+team-1)%Colors.GetLength(0),level%Colors.GetLength(1)];
            return choices;
        }
    }
}
