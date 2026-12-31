var refProfiles = {
  custom: { name: "Custom", minutes: 30, periods: 1, points: [1], penalties: [] },
  football: { name: "Football", minutes: 45, periods: 2, next: "Next half", points: [1], countUp: true, stoppage: true, penalties: [] },
  handball: { name: "Handball", minutes: 30, periods: 2, next: "Next half", points: [1],
    penalties: [{ name: "Suspension", seconds: 120 }] },
  basketball: { name: "Basketball", minutes: 10, periods: 4, next: "Next quarter", overtime: 5, points: [1, 2, 3], penalties: [] },
  volleyball: { name: "Volleyball", minutes: 0, periods: 5, points: [1],
    setTarget: 25, decidingTarget: 15, setsToWin: 3, penalties: [] },
  rugby: { name: "Rugby union", minutes: 40, periods: 2, next: "Next half", points: [5, 2, 3, 7], countUp: true, stoppage: true,
    penalties: [{ name: "Yellow card", seconds: 600 }] },
  fieldhockey: { name: "Field hockey", minutes: 15, periods: 4, next: "Next quarter", points: [1],
    penalties: [{ name: "Green card", seconds: 120 }, { name: "Yellow card", seconds: 300 }] },
  icehockey: { name: "Ice hockey", minutes: 20, periods: 3, points: [1],
    penalties: [{ name: "Minor", seconds: 120 }, { name: "Major", seconds: 300 }, { name: "Misconduct", seconds: 600 }] },
  futsal: { name: "Futsal", minutes: 20, periods: 2, next: "Next half", points: [1],
    penalties: [{ name: "Team reduction", seconds: 120 }] }
};

if (typeof exports !== "undefined") exports.profiles = refProfiles;
