namespace Island
{
    // 座標以 1000 × 600 的海圖為準。單機 0 空地、1 玩家、2 起為電腦，星座另由 Roster 配置。
    public readonly struct Port
    {
        public readonly int X, Y, Team, Count;
        public Port(int x, int y, int count, int team = 0)
        {
            X = x;
            Y = y;
            Count = count;
            Team = team;
        }
    }

    public sealed class Stage
    {
        public readonly Port[] Ports;
        // ThinkTicks 是電腦成功派兵後的等待步數，EnemyGrowth 是每塊地補一顆的步數。
        public readonly int Radius, ThinkTicks, EnemyGrowth, Factions;
        public Stage(int radius, int thinkTicks, int enemyGrowth, params Port[] ports)
        {
            Ports = ports;
            Radius = radius;
            ThinkTicks = thinkTicks;
            EnemyGrowth = enemyGrowth;
            foreach (var port in ports) if (port.Team > Factions) Factions = port.Team;
        }
    }

    public static class Campaign
    {
        public static readonly Stage[] All =
        {
            // 繞過中間的空地直攻，會追不上對手的增長。先拿下兩側較有利。
            new Stage(164, 170, 36,
                new Port(223,336,20,1), new Port(447,194,4), new Port(541,408,7), new Port(777,258,22,2)),
            new Stage(154, 122, 31,
                new Port(202,210,19,1), new Port(375,397,5), new Port(511,184,9),
                new Port(646,413,5), new Port(798,221,26,2)),
            new Stage(144, 103, 28,
                new Port(191,383,18,1), new Port(315,190,6), new Port(475,337,10),
                new Port(617,161,6), new Port(682,424,8), new Port(832,291,22,2)),
            new Stage(135, 94, 27,
                new Port(157,294,23,1), new Port(345,156,5), new Port(349,414,4),
                new Port(510,287,12), new Port(673,172,8,2), new Port(626,435,5), new Port(828,334,13,2)),
            // 新對手從另一側加入，也會互相爭奪地盤。
            new Stage(129, 83, 26,
                new Port(163,328,21,1), new Port(314,162,6), new Port(342,436,4),
                new Port(452,287,9), new Port(602,143,19,2), new Port(600,428,7),
                new Port(751,281,5), new Port(842,429,22,3)),
            new Stage(125, 76, 25,
                new Port(477,449,24,1), new Port(258,422,5), new Port(711,429,7),
                new Port(157,242,19,3), new Port(338,166,5), new Port(500,265,10),
                new Port(558,118,6), new Port(694,251,6), new Port(852,169,19,2)),
            // 後四關留出看數字和選下一塊地的時間，讓玩家先站穩腳步。
            new Stage(118, 75, 25,
                new Port(141,218,22,1), new Port(220,424,9), new Port(326,140,10),
                new Port(349,302,14), new Port(459,448,7,3), new Port(508,233,10),
                new Port(636,116,22,2), new Port(692,316,6), new Port(820,460,12,3), new Port(858,217,14,2)),
            new Stage(113, 72, 25,
                new Port(177,432,23,1), new Port(129,237,8), new Port(344,342,7),
                new Port(308,138,11,3), new Port(480,473,5), new Port(485,210,7),
                new Port(651,128,6), new Port(577,326,10), new Port(723,442,18,2),
                new Port(774,265,8), new Port(863,140,17,4)),
            new Stage(108, 70, 24,
                new Port(132,305,23,1), new Port(279,142,7), new Port(273,464,8),
                new Port(345,291,9), new Port(488,123,13,3), new Port(505,448,25,2),
                new Port(539,268,8), new Port(669,148,5,3), new Port(703,340,6),
                new Port(680,491,22,2), new Port(861,203,15,4), new Port(857,417,6)),
            new Stage(106, 65, 24,
                new Port(132,404,23,1), new Port(117,213,5), new Port(288,303,6),
                new Port(306,116,10,2), new Port(335,473,4), new Port(463,221,8,2),
                new Port(491,383,9), new Port(617,116,5), new Port(630,284,8),
                new Port(650,478,14,3), new Port(775,203,12,4), new Port(809,372,5,3),
                new Port(896,484,6), new Port(896,109,18,4))
        };
    }
}
