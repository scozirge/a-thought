using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace FriendLens
{
    [Serializable] public class Question
    {
        public string topic, text;
        public string[] choices;

        public bool HasChoice(int index) => choices != null && index >= 0 && index < choices.Length;
        public bool Valid() => !string.IsNullOrWhiteSpace(text) && choices != null && choices.Length >= 2
            && !choices.Any(string.IsNullOrWhiteSpace) && choices.Distinct().Count() == choices.Length;
        public string ChoiceKey(int index) => text + "|" + choices[index];
        public string TitleFor(string name) => text.Replace("{name}", name);

        public Question ForSpeaker(string name)
        {
            return new Question { topic = topic, text = TitleFor(name), choices = choices };
        }
    }

    public sealed class QuestionBank
    {
        public readonly Question[] Items;
        public const string RefreshHost = "請房主重新整理，載入新題庫。";
        readonly Random random = new Random(Guid.NewGuid().GetHashCode());

        public QuestionBank(string text)
        {
            Items = text.Split(new[] { '\n' }, StringSplitOptions.RemoveEmptyEntries).Select(line => {
                var parts = line.Trim().Split('|');
                if (parts.Length < 4 || string.IsNullOrWhiteSpace(parts[0])) throw new FormatException("題目格式錯誤：" + line);
                var question = new Question { topic = parts[0], text = parts[1], choices = parts.Skip(2).ToArray() };
                if (!question.Valid()) throw new FormatException("每題至少要有兩個不同的選項：" + line);
                return question;
            }).ToArray();
            if (Items.Length < 2 || Items.Select(q => q.text).Distinct().Count() != Items.Length)
                throw new FormatException("請檢查題庫數量與重複題目");
        }

        public List<int> Deal(int last)
        {
            var deck = Shuffle(Enumerable.Range(0, Items.Length));
            if (deck[0] == last) { var next = deck[1]; deck[1] = last; deck[0] = next; }
            return deck;
        }

        public int IndexOf(Question question, string speaker = null)
        {
            if (question?.choices == null) return -1;
            return Array.FindIndex(Items, q => (speaker == null ? q.text : q.TitleFor(speaker)) == question.text
                && q.choices.SequenceEqual(question.choices));
        }

        public int Draw(ref List<int> remaining, int previous)
        {
            if (remaining == null || remaining.Count == 0 || remaining.Any(i => i < 0 || i >= Items.Length)) remaining = Deal(previous);
            int drawn = remaining[0];
            remaining.RemoveAt(0);
            return drawn;
        }

        public List<T> Shuffle<T>(IEnumerable<T> values)
        {
            var list = values.ToList();
            for (int i = list.Count - 1; i > 0; i--)
            {
                int j = random.Next(i + 1);
                T other = list[j]; list[j] = list[i]; list[i] = other;
            }
            return list;
        }
    }

    [Serializable] public sealed class HandsetGame
    {
        public int turn, question = -1, choice = -1;
        public string choiceKey;
        public List<int> remaining = new List<int>();

        public bool Next(QuestionBank bank, int expectedTurn)
        {
            if (expectedTurn != turn) return false;
            question = bank.Draw(ref remaining, question);
            turn++;
            choice = -1;
            choiceKey = null;
            return true;
        }

        public bool Choose(QuestionBank bank, int expectedTurn, int option)
        {
            if (turn == 0 || expectedTurn != turn || question < 0 || question >= bank.Items.Length || !bank.Items[question].HasChoice(option)) return false;
            choice = option;
            choiceKey = bank.Items[question].ChoiceKey(option);
            return true;
        }

        public void RestoreChoice(QuestionBank bank)
        {
            if (choice >= 0 && (question < 0 || question >= bank.Items.Length || !bank.Items[question].HasChoice(choice)
                || choiceKey != bank.Items[question].ChoiceKey(choice)))
            {
                choice = -1;
                choiceKey = null;
            }
        }

        public bool CanResume(QuestionBank bank)
        {
            int count = bank.Items.Length;
            return turn > 0 && question >= 0 && question < count && choice >= -1 && choice < bank.Items[question].choices.Length
                && remaining != null && remaining.Count == (count - turn % count) % count
                && remaining.All(i => i >= 0 && i < count && i != question) && remaining.Distinct().Count() == remaining.Count;
        }
    }

    [Serializable] public class Seat
    {
        public int id;
        public string nick, ticket;
    }

    [Serializable] public class PublicSeat
    {
        public int id;
        public string nick;
        public bool online;
    }

    [Serializable] public class RoundView
    {
        public string book, phase, speakerName;
        public int round, self, speaker, next, audience, received;
        public int myChoice = -1, correct = -1;
        public bool canVote, speakerReady, canReveal;
        public Question question;
        public PublicSeat[] people;
        public int[] counts, percents;
    }

    // Only the host stores the book. Each device receives its own RoundView.
    [Serializable] public class RoomBook
    {
        public string book = Guid.NewGuid().ToString("N");
        public List<Seat> seats = new List<Seat>();
        public List<int> deck = new List<int>(), eligible = new List<int>();
        public Dictionary<int, int> ballots = new Dictionary<int, int>();
        public int round, speaker, question = -1;
        public Question roundQuestion;
        public bool revealed;
        [NonSerialized] public HashSet<int> online = new HashSet<int>();
        public const int Capacity = 24;

        public static string Name(string raw)
        {
            var value = new string((raw ?? "").Where(c => !char.IsControl(c)).ToArray()).Trim();
            var info = new StringInfo(value);
            return info.LengthInTextElements > 12 ? info.SubstringByTextElements(0, 12) : value;
        }

        public Seat Arrive(string ticket, string nick)
        {
            var seat = seats.Find(s => s.ticket == ticket);
            if (seat == null)
            {
                seat = new Seat { id = seats.Count + 1, ticket = ticket, nick = Name(nick) };
                seats.Add(seat);
            }
            online.Add(seat.id);
            return seat;
        }

        public int Next()
        {
            var ordered = online.OrderBy(x => x).ToList();
            int following = ordered.FirstOrDefault(id => id > speaker);
            return following > 0 ? following : ordered.FirstOrDefault();
        }

        public bool Start(QuestionBank bank, int chosen)
        {
            if (online.Count < 2 || !online.Contains(chosen)) return false;
            question = bank.Draw(ref deck, question);
            roundQuestion = bank.Items[question];
            speaker = chosen;
            round++;
            revealed = false;
            eligible = online.OrderBy(id => id).ToList();
            ballots.Clear();
            return true;
        }

        public void RestoreQuestions(QuestionBank bank)
        {
            if (round == 0) return;
            int index = bank.IndexOf(roundQuestion);
            if (index < 0)
            {
                deck = bank.Deal(-1);
                index = bank.Draw(ref deck, -1);
                // A pending vote for the retired question must never count towards its replacement.
                round++;
                ballots.Clear();
                revealed = false;
            }
            else if (index != question) deck = bank.Deal(index).Where(i => i != index).ToList();
            question = index;
            roundQuestion = bank.Items[index];
        }

        public bool Choose(int seat, int expectedRound, int choice)
        {
            if (round != expectedRound || revealed || !eligible.Contains(seat) || !online.Contains(seat)
                || roundQuestion?.HasChoice(choice) != true || ballots.ContainsKey(seat)) return false;
            ballots.Add(seat, choice);
            if (ballots.Count == eligible.Count) revealed = true;
            return true;
        }

        public bool ReadyToReveal => !revealed && ballots.ContainsKey(speaker) && ballots.Count > 1;

        public bool Reveal()
        {
            if (!ReadyToReveal) return false;
            revealed = true;
            return true;
        }

        public static int[] Percentages(int[] counts)
        {
            int total = counts.Sum();
            if (total == 0) return new int[counts.Length];
            var values = counts.Select(n => n * 100 / total).ToArray();
            var remainderOrder = Enumerable.Range(0, counts.Length).OrderByDescending(i => counts[i] * 100 % total);
            foreach (int index in remainderOrder.Take(100 - values.Sum())) values[index]++;
            return values;
        }

        public RoundView View(QuestionBank bank, int self)
        {
            var view = new RoundView {
                book = book, round = round, speaker = speaker, self = self, next = Next(),
                phase = round == 0 ? "lobby" : revealed ? "result" : "vote",
                people = seats.Where(s => online.Contains(s.id) || eligible.Contains(s.id))
                    .Select(s => new PublicSeat { id = s.id, nick = s.nick, online = online.Contains(s.id) }).ToArray()
            };
            if (round == 0) return view;
            view.speakerName = seats.Find(s => s.id == speaker).nick;
            view.question = (roundQuestion ?? bank.Items[question]).ForSpeaker(view.speakerName);
            view.myChoice = ballots.TryGetValue(self, out var mine) ? mine : -1;
            view.canVote = !revealed && eligible.Contains(self) && view.myChoice < 0;
            view.speakerReady = ballots.ContainsKey(speaker);
            view.received = ballots.Count - (view.speakerReady ? 1 : 0);
            view.audience = eligible.Count - 1;
            view.canReveal = self == 1 && ReadyToReveal;
            if (revealed)
            {
                view.correct = ballots[speaker];
                view.counts = new int[view.question.choices.Length];
                foreach (var vote in ballots) if (vote.Key != speaker) view.counts[vote.Value]++;
                view.percents = Percentages(view.counts);
            }
            return view;
        }
    }
}
