/**
 * i18n/en.js - English dictionary for the shared Portal and game shell (round result, "How to play" dialog, challenges...).
 * Every key must also exist in vi.js (tests/e2e/i18n.spec.mjs checks both files). Learning content is intentionally not translated.
 */
MiniI18n.register("en", {
    "common.close": "Close",

    // Round result screen (result-screen.js)
    "rs.kicker": "ROUND RESULT",
    "rs.win": "You won!",
    "rs.over": "Round over",
    "rs.points": "points",
    "rs.replay": "Play again",
    "rs.lobby": "Back to lobby",
    "rs.share": "Share",
    "rs.guest": "Guest",
    "rs.starsLabel": "Stars",
    "rs.stars": "Stars: {n} out of 3",
    "rs.newBest": "New record!",
    "rs.newBestBy": "New record! +{d} over your old record",
    "rs.toRecord": "{d} points to your record",
    "rs.vsRecord": "+{d} vs. your record",
    "rs.levelUp": "Level up!",
    "rs.newAchievement": "New achievement",
    "rs.saved": "Image saved and link copied",
    "rs.copied": "Link copied",
    "rs.shareFail": "Couldn't share",
    "rs.card.challenge": "Can you beat it?",
    "rs.card.try": "Try to beat me!",
    "rs.share.text": "{name} scored {score} {label} in {game}",
    "rs.share.challenge": ". Play this exact round and beat me!",
    "rs.share.try": ". Think you can beat me?",

    // "How to play" dialog (how-to-play.js)
    "howto.button": "❓ How to play",
    "howto.title": "How to play",
    "howto.prev": "‹ Back",
    "howto.next": "Next ›",
    "howto.all": "Show all",
    "howto.steps": "Step by step",

    // Player name, challenges, unlocks, effects, maintenance
    "player.locked": "Name comes from your account — change it in the Profile tab on the Portal",
    "challenge.friend": "a friend",
    "challenge.beat": "You beat {who}'s {n} points!",
    "challenge.tie": "Tied with {who} ({n} points)",
    "challenge.left": "{n} points to beat {who}",
    "challenge.banner": "Challenge: beat {who}'s {n} points",
    "unlock.lock": "Unlocks at level {n}",
    "fx.record": "NEW RECORD!",
    "guard.title": "Game under maintenance",
    "guard.text": "This game is temporarily closed. Please come back later!",
    "guard.home": "Back to the game portal"
});
