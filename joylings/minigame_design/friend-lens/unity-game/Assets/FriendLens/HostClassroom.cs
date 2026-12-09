using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace FriendLens
{
    [Serializable] public sealed class LessonCard
    {
        public Question question;
        public int answer = -1;
        public bool shown, reviewShown;
        public Dictionary<int, int> before = new Dictionary<int, int>(), after = new Dictionary<int, int>();
        public Dictionary<string, int> audienceBefore = new Dictionary<string, int>(), audienceAfter = new Dictionary<string, int>();
        public int[] publishedBefore, publishedAfter;

        public int[] CountGuesses(int subject, bool firstRound)
        {
            var published = firstRound ? publishedBefore : publishedAfter;
            if (published != null && published.Length == question.choices.Length && published.All(n => n >= 0)) return published;
            var counts = new int[question.choices.Length];
            // Older lessons could record the subject guessing their own answer on the host phone.
            foreach (var ballot in firstRound ? before : after)
                if (ballot.Key != subject) counts[ballot.Value]++;
            foreach (int choice in (firstRound ? audienceBefore : audienceAfter).Values)
                counts[choice]++;
            return counts;
        }

        public void FreezeGuesses(int subject, bool firstRound)
        {
            var counts = CountGuesses(subject, firstRound);
            if (firstRound) publishedBefore = counts;
            else publishedAfter = counts;
        }
    }

    [Serializable] public sealed class ClassStudent
    {
        public string name;
        public int completed;
        public bool attended;
        public List<LessonCard> cards = new List<LessonCard>();
    }

    [Serializable] public sealed class RecallQuestion { public int student, entry; }
    public sealed class QuestionScore
    {
        public string question, answer;
        public int beforeRight, beforeTotal, afterRight, afterTotal;
    }
    public sealed class Understanding
    {
        public string name;
        public int beforeRight, beforeTotal, beforePercent;
        public int afterRight, afterTotal, afterPercent = -1;
        public QuestionScore[] questions;
    }

    public sealed class ClassroomView
    {
        public string phase, name;
        public int revision, turn, selected, number, total, completed, people, subjects, received, expected;
        public int target = -1, choice = -1, correct = -1;
        public bool canStart, canReview, canVote, canAdvance, anonymous;
        public string[] names, removedPresets;
        public int[] waiting, counts, percents;
        public Question question;
        public Understanding[] scores;
    }

    [Serializable] public sealed class HostClassroom
    {
        public const int BatchSize = 5;
        public int version = 2, revision, turn, selected = -1, reviewIndex, rosterVersion, resetVersion;
        public string phase = "roster", book = Guid.NewGuid().ToString("N");
        public List<ClassStudent> students = new List<ClassStudent>();
        public List<string> removedPresets = new List<string>();
        public List<RecallQuestion> review = new List<RecallQuestion>();
        public Session connection;
        // Pre-0.9 rooms used student IDs for network votes. An upgraded device may have already voted on the open turn.
        public Dictionary<string, int> bindings = new Dictionary<string, int>();
        public int audienceSinceTurn = -1;
        [NonSerialized] readonly HashSet<string> onlineAudience = new HashSet<string>();
        [NonSerialized] string[] presetNames = Array.Empty<string>();

        public static HostClassroom Open(QuestionBank bank, string json, string[] presets = null, bool practice = false)
        {
            var room = Restore(bank, json);
            room.presetNames = presets ?? Array.Empty<string>();
            if (!practice && room.rosterVersion == 0 && room.phase == "roster" && room.students.All(s => s.cards.Count == 0) && room.AddPresets()) room.revision++;
            return room;
        }

        // Apply a confirmed roster edit to the latest votes when another local tab advanced this lesson.
        public HostClassroom NewerProgress(QuestionBank bank, string checkpoint)
        {
            var latest = Open(bank, checkpoint, presetNames, true);
            if (latest.book != book || latest.rosterVersion != rosterVersion || latest.revision <= revision) return null;
            latest.connection = connection ?? latest.connection;
            return latest;
        }

        bool AddPresets()
        {
            // Append to existing seats: ballots and connected computers refer to their numeric IDs.
            int previous = selected, count = students.Count;
            foreach (string name in presetNames) Add(name);
            selected = previous >= 0 ? previous : students.Count > 0 ? 0 : -1;
            return count != students.Count;
        }

        static HostClassroom Restore(QuestionBank bank, string json)
        {
            var fresh = new HostClassroom();
            if (string.IsNullOrWhiteSpace(json)) return fresh;
            try
            {
                var data = JObject.Parse(json);
                if ((int?)data["version"] == 2)
                {
                    var saved = data.ToObject<HostClassroom>();
                    if (saved != null && saved.Valid())
                    {
                        if (saved.phase == "before") { saved.phase = "after"; saved.revision++; }
                        saved.RestoreQuestions(bank);
                        // Old checkpoints recorded answers and votes but had no attendance field.
                        bool inFirstRound = saved.phase == "roster" || saved.phase == "play";
                        for (int id = 0; id < saved.students.Count; id++)
                        {
                            var student = saved.students[id];
                            if (student.cards.Any(c => c.answer >= 0)) student.attended = true;
                            foreach (var card in student.cards)
                            {
                                foreach (int voter in card.before.Keys.Concat(card.after.Keys)) saved.students[voter].attended = true;
                                // Recover announced totals from older checkpoints before any roster edits.
                                if (card.shown || (!inFirstRound && card.answer >= 0)) card.FreezeGuesses(id, true);
                                else card.publishedBefore = null;
                                if (card.reviewShown) card.FreezeGuesses(id, false);
                                else card.publishedAfter = null;
                            }
                        }
                        return saved;
                    }
                }
                // The previous demo did not record individual classmates' guesses.
                // Bring forward real roster names only; keep the old checkpoint in its own storage key.
                if (data["students"] is JArray roster)
                    foreach (var pupil in roster.OfType<JObject>())
                    {
                        string name = (string)pupil["name"];
                        if (name == "第 1 位同學" && roster.Count > 1 && !(pupil["history"]?.HasValues ?? false)) continue;
                        fresh.Add(name);
                    }
                if (fresh.students.Count > 0) fresh.selected = 0;
            }
            catch (JsonException) { }
            catch (FormatException) { }
            return fresh;
        }

        void RestoreQuestions(QuestionBank bank)
        {
            int firstChanged = -1;
            bool advanced = false;
            for (int id = 0; id < students.Count; id++)
            {
                var student = students[id];
                // Older phones returned to the roster without advancing a revealed card.
                if ((phase != "play" || id != selected) && student.completed < student.cards.Count && student.cards[student.completed].shown)
                {
                    student.completed++;
                    advanced = true;
                }
                var indices = student.cards.Select(c => bank.IndexOf(c.question)).ToArray();
                if (!indices.Contains(-1)) continue;
                if (firstChanged < 0) firstChanged = id;
                // Keep answers and votes only when both the prompt and the ordered choices still match.
                var kept = student.cards.Where((c, i) => indices[i] >= 0).ToList();
                student.completed = indices.Take(student.completed).Count(i => i >= 0);
                var replacements = bank.Deal(-1).Except(indices).Take(BatchSize - kept.Count);
                kept.AddRange(replacements.Select(i => new LessonCard { question = bank.Items[i] }));
                student.cards = kept;
            }
            if (firstChanged < 0)
            {
                if (advanced) revision++;
                return;
            }
            if (phase != "play" && phase != "roster")
            {
                review.Clear(); reviewIndex = 0;
                selected = firstChanged; phase = "play";
            }
            turn++; revision++;
        }

        bool Valid()
        {
            if (!Guid.TryParseExact(book, "N", out _) || students == null || review == null || bindings == null || removedPresets == null ||
                resetVersion < 0 || resetVersion > rosterVersion ||
                revision < 0 || turn < 0 || selected < -1 || selected >= students.Count || (selected < 0 && students.Count > 0)) return false;
            for (int i = 0; i < students.Count; i++)
            {
                var s = students[i];
                if (s == null || string.IsNullOrWhiteSpace(s.name) || s.cards == null || (s.cards.Count != 0 && s.cards.Count != BatchSize)
                    || s.completed < 0 || s.completed > s.cards.Count) return false;
                foreach (var card in s.cards)
                    if (card?.question?.Valid() != true || (card.answer != -1 && !card.question.HasChoice(card.answer))
                        || ((card.shown || card.reviewShown) && card.answer < 0) || !ValidVotes(card.before, card.question)
                        || card.before.ContainsKey(i) || !ValidVotes(card.after, card.question)
                        || !ValidAudienceVotes(card.audienceBefore, card.question) || !ValidAudienceVotes(card.audienceAfter, card.question)) return false;
                if (s.cards.Take(s.completed).Any(c => !c.shown) || s.cards.Select(c => c.question.text).Distinct().Count() != s.cards.Count) return false;
            }
            if (bindings.Values.Any(id => id < 0 || id >= students.Count) || reviewIndex < 0 || reviewIndex > review.Count) return false;
            if (phase == "roster" || phase == "play")
                return review.Count == 0 && (phase == "roster" || (selected >= 0 && students[selected].completed < students[selected].cards.Count));
            if (review.Count == 0 || review.Count != AnsweredCount || review.Any(p => p == null || p.student < 0 || p.student >= students.Count
                || p.entry < 0 || p.entry >= students[p.student].cards.Count || students[p.student].cards[p.entry].answer < 0)
                || review.Select(p => (p.student, p.entry)).Distinct().Count() != review.Count) return false;
            if (phase == "review") return reviewIndex < review.Count;
            return reviewIndex == review.Count && (phase == "sealed" || phase == "before" || phase == "after" || phase == "end");
        }

        bool ValidVotes(Dictionary<int,int> votes, Question question) =>
            votes != null && votes.All(p => p.Key >= 0 && p.Key < students.Count && question.HasChoice(p.Value));
        static bool ValidAudienceVotes(Dictionary<string,int> votes, Question question) =>
            votes != null && votes.All(p => Guid.TryParseExact(p.Key, "N", out _) && question.HasChoice(p.Value));
        int AnsweredCount => students.Sum(s => s.cards.Count(c => c.answer >= 0));
        int Attendance => students.Count(s => s.attended);
        bool Asking => phase == "play" || phase == "review";
        int Target => phase == "play" ? selected : review[reviewIndex].student;
        LessonCard Current => phase == "play" ? students[selected].cards[students[selected].completed]
            : students[Target].cards[review[reviewIndex].entry];
        bool Revealed => phase == "play" ? Current.shown : Current.reviewShown;
        Dictionary<int,int> Ballots => phase == "play" ? Current.before : Current.after;
        Dictionary<string,int> AudienceBallots => phase == "play" ? Current.audienceBefore : Current.audienceAfter;

        public void SetAudience(IEnumerable<string> tickets)
        {
            onlineAudience.Clear();
            onlineAudience.UnionWith(tickets);
            if (audienceSinceTurn < 0 && onlineAudience.Count > 0) audienceSinceTurn = turn;
        }

        int AudienceChoice(string ticket)
        {
            if (AudienceBallots.TryGetValue(ticket, out int choice)) return choice;
            return turn == audienceSinceTurn && bindings.TryGetValue(ticket, out int oldSeat) && oldSeat != Target
                && Ballots.TryGetValue(oldSeat, out choice) ? choice : -1;
        }

        public bool VoteAudience(string ticket, int questionTurn, int choice)
        {
            if (!onlineAudience.Contains(ticket) || !Asking || turn != questionTurn || !Current.question.HasChoice(choice)
                || Revealed || AudienceChoice(ticket) >= 0) return false;
            AudienceBallots.Add(ticket, choice);
            revision++;
            return true;
        }

        bool Add(string raw)
        {
            string name = RoomBook.Name(raw);
            if (name.Length == 0) return false;
            int id = students.FindIndex(s => string.Equals(name, s.name, StringComparison.OrdinalIgnoreCase));
            if (id < 0) { id = students.Count; students.Add(new ClassStudent { name = name }); }
            removedPresets.RemoveAll(n => string.Equals(n, name, StringComparison.OrdinalIgnoreCase));
            selected = id;
            return true;
        }

        static Dictionary<int, int> RemoveVoter(Dictionary<int, int> votes, int id) =>
            votes.Where(p => p.Key != id).ToDictionary(p => p.Key > id ? p.Key - 1 : p.Key, p => p.Value);

        bool RemoveStudent(int id, string name)
        {
            // Practice and older lessons can offer preset names that have not taken a seat.
            if (id == -1)
            {
                if (!presetNames.Contains(name) || removedPresets.Contains(name, StringComparer.OrdinalIgnoreCase)
                    || students.Any(s => string.Equals(s.name, name, StringComparison.OrdinalIgnoreCase))) return false;
                removedPresets.Add(name);
                return true;
            }
            if (id < 0 || id >= students.Count || students[id].name != name) return false;
            if (presetNames.Contains(name, StringComparer.OrdinalIgnoreCase)) removedPresets.Add(name);
            students.RemoveAt(id);
            foreach (var card in students.SelectMany(s => s.cards))
            {
                card.before = RemoveVoter(card.before, id);
                card.after = RemoveVoter(card.after, id);
            }
            bindings = bindings.Where(p => p.Value != id).ToDictionary(p => p.Key, p => p.Value > id ? p.Value - 1 : p.Value);
            // Count surviving pairs before the cursor before changing their seat numbers.
            reviewIndex -= review.Take(reviewIndex).Count(p => p.student == id);
            review.RemoveAll(p => p.student == id);
            foreach (var pair in review) if (pair.student > id) pair.student--;
            if (students.Count == 0 || (phase == "play" && selected == id)
                || (phase != "play" && phase != "roster" && review.Count == 0)) phase = "roster";
            else if (phase == "review" && reviewIndex == review.Count) phase = "sealed";
            if (selected > id) selected--;
            else if (selected == id) selected = Math.Min(id, students.Count - 1);
            return true;
        }

        void ResetAnswers()
        {
            foreach (var student in students) { student.cards.Clear(); student.completed = 0; student.attended = false; }
            review.Clear();
            reviewIndex = 0;
            phase = "roster";
        }

        bool Start(QuestionBank bank)
        {
            if (students.Count == 0) return false;
            var student = students[selected];
            if (student.completed == BatchSize) return false;
            if (student.cards.Count == 0)
                student.cards = bank.Deal(-1).Take(BatchSize).Select(i => new LessonCard { question = bank.Items[i] }).ToList();
            phase = "play"; turn++;
            return true;
        }

        bool BeginExam(QuestionBank bank)
        {
            if (AnsweredCount == 0) return false;
            var decks = students.Select((s, id) => new Queue<RecallQuestion>(bank.Shuffle(
                Enumerable.Range(0, s.cards.Count).Where(i => s.cards[i].answer >= 0)
                    .Select(i => new RecallQuestion { student = id, entry = i })))).Where(q => q.Count > 0).ToList();
            // Take one random card per remaining student before giving anyone another turn.
            var pairs = new List<RecallQuestion>();
            while (decks.Count > 0)
            {
                var wave = bank.Shuffle(decks);
                if (wave.Count > 1 && pairs.Count > 0 && wave[0].Peek().student == pairs[pairs.Count - 1].student)
                    (wave[0], wave[1]) = (wave[1], wave[0]);
                foreach (var deck in wave) pairs.Add(deck.Dequeue());
                decks.RemoveAll(deck => deck.Count == 0);
            }
            // A host may move to review after choosing an answer but before revealing that last question.
            foreach (var pair in pairs) students[pair.student].cards[pair.entry].FreezeGuesses(pair.student, true);
            int voters = Attendance;
            bool AlreadyAnswered(RecallQuestion p)
            {
                var card = students[p.student].cards[p.entry];
                if (card.reviewShown) return true;
                return audienceSinceTurn < 0 ? card.after.Count == voters
                    : card.audienceAfter.Count > 0 && onlineAudience.All(card.audienceAfter.ContainsKey);
            }
            review = pairs.OrderByDescending(AlreadyAnswered).ToList();
            reviewIndex = review.TakeWhile(AlreadyAnswered).Count();
            phase = reviewIndex == review.Count ? "sealed" : "review"; turn++;
            return true;
        }

        public bool Vote(int voter, int questionTurn, int choice)
        {
            if (!Asking || Revealed || questionTurn != turn || voter < 0 || voter >= students.Count || !Current.question.HasChoice(choice)
                || voter == Target || (phase == "review" && !students[voter].attended)
                || Ballots.ContainsKey(voter)) return false;
            students[voter].attended = true;
            Ballots.Add(voter, choice);
            revision++;
            return true;
        }

        public bool Act(QuestionBank bank, Intent input)
        {
            if (input == null) return false;
            if (input.op == "ballot") return Vote(input.student, input.turn, input.value);
            if (input.round != revision) return false;
            if (input.op == "remove-student" || input.op == "reset-answers")
            {
                if (input.op == "remove-student")
                {
                    if (!RemoveStudent(input.value, input.nick)) return false;
                    if (input.value >= 0) turn++;
                }
                else
                {
                    if (input.nick != "清除全部作答") return false;
                    ResetAnswers();
                    resetVersion = rosterVersion + 1;
                    turn++;
                }
                rosterVersion++; revision++;
                return true;
            }
            switch (phase)
            {
                case "roster":
                    if (input.op == "add") { if (!Add(input.nick)) return false; }
                    else if (input.op == "select" && input.value >= 0 && input.value < students.Count) selected = input.value;
                    else if (input.op == "start") { if (!Start(bank)) return false; }
                    else if (input.op == "review") { if (!BeginExam(bank)) return false; }
                    else return false;
                    break;
                case "play":
                    var card = Current;
                    if (input.op == "choose" && !card.shown && card.question.HasChoice(input.value))
                    { card.answer = input.value; students[selected].attended = true; }
                    else if (input.op == "reveal" && !card.shown && card.answer >= 0)
                    {
                        card.FreezeGuesses(Target, true);
                        card.shown = true;
                    }
                    else if (input.op == "roster" || (input.op == "next" && card.shown))
                    {
                        if (card.shown) students[selected].completed++;
                        if (input.op == "roster" || students[selected].completed == BatchSize)
                        {
                            phase = "roster";
                            if (card.shown)
                            {
                                int next = students.FindIndex(selected + 1, s => s.completed < BatchSize);
                                if (next < 0) next = students.FindIndex(s => s.completed < BatchSize);
                                if (next >= 0) selected = next;
                            }
                        }
                        turn++;
                    }
                    else return false;
                    break;
                case "review":
                    if (input.op == "reveal")
                    {
                        if (Revealed) return false;
                        Current.FreezeGuesses(Target, false);
                        Current.reviewShown = true;
                        break;
                    }
                    if (input.op != "next" || !Revealed) return false;
                    if (++reviewIndex == review.Count) phase = "sealed";
                    turn++;
                    break;
                case "sealed": if (input.op != "publish") return false; phase = "after"; break;
                case "after": if (input.op != "finish") return false; phase = "end"; break;
                default: return false;
            }
            revision++;
            return true;
        }

        static int Rate(int right, int total) => total == 0 ? -1 : (100 * right + total / 2) / total;

        Understanding[] Scores(bool includeQuestions)
        {
            return students.Select((s, id) => {
                var row = new Understanding { name = s.name };
                var questions = includeQuestions ? new List<QuestionScore>() : null;
                foreach (var c in s.cards.Where(c => c.answer >= 0))
                {
                    var before = c.CountGuesses(id, true);
                    var after = c.CountGuesses(id, false);
                    int beforeRight = before[c.answer], beforeTotal = before.Sum();
                    int afterRight = after[c.answer], afterTotal = after.Sum();
                    row.beforeRight += beforeRight;
                    row.beforeTotal += beforeTotal;
                    row.afterRight += afterRight;
                    row.afterTotal += afterTotal;
                    questions?.Add(new QuestionScore {
                        question = c.question.TitleFor(s.name), answer = c.question.choices[c.answer],
                        beforeRight = beforeRight, beforeTotal = beforeTotal, afterRight = afterRight, afterTotal = afterTotal
                    });
                }
                row.beforePercent = Rate(row.beforeRight, row.beforeTotal);
                row.afterPercent = Rate(row.afterRight, row.afterTotal);
                row.questions = questions?.ToArray();
                return row;
            }).Where((row, id) => students[id].cards.Any(c => c.answer >= 0)).ToArray();
        }

        public ClassroomView View(string audienceTicket = null)
        {
            bool host = audienceTicket == null;
            var v = new ClassroomView { phase = phase, revision = revision, turn = turn, selected = selected,
                anonymous = !host, people = students.Count };
            if (host) v.names = students.Select(s => s.name).ToArray();
            if (host) v.removedPresets = removedPresets.ToArray();
            if (phase == "after") { v.scores = Scores(host); return v; }
            if (phase == "sealed" || phase == "end") return v;
            if (phase == "roster")
            {
                v.name = selected >= 0 ? students[selected].name : "第 1 位同學";
                v.completed = selected >= 0 ? students[selected].completed : 0;
                v.total = AnsweredCount; v.subjects = students.Count(s => s.cards.Any(c => c.answer >= 0));
                v.canStart = host && selected >= 0 && v.completed < BatchSize; v.canReview = host && v.total > 0;
                return v;
            }
            var c = Current;
            bool first = phase == "play";
            v.target = Target; v.name = students[v.target].name; v.question = c.question.ForSpeaker(v.name);
            v.number = first ? students[selected].completed + 1 : reviewIndex + 1;
            v.total = first ? BatchSize : review.Count;
            var counts = c.CountGuesses(v.target, first);
            v.received = counts.Sum();
            v.expected = audienceSinceTurn >= 0
                ? v.received + onlineAudience.Count(ticket => AudienceChoice(ticket) < 0)
                : Math.Max(v.received, Attendance - (students[v.target].attended ? 1 : 0));
            v.choice = host ? (first ? c.answer : -1) : AudienceChoice(audienceTicket);
            bool open = !Revealed;
            v.canVote = !host && open && v.choice < 0;
            v.canAdvance = host && c.answer >= 0;
            if (host && open) v.waiting = Enumerable.Range(0, students.Count)
                .Where(id => id != v.target && (first || students[id].attended) && !Ballots.ContainsKey(id)).ToArray();
            if (!open)
            {
                v.correct = c.answer;
                v.counts = counts;
                v.percents = RoomBook.Percentages(v.counts);
            }
            return v;
        }
    }
}
