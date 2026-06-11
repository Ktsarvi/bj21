"use strict";

/* ====================== CARD ====================== */
class Card {
  constructor(rank, suit) {
    this.rank = rank; // '2'..'10','J','Q','K','A'
    this.suit = suit; // '♠','♥','♦','♣'
  }
  // Base value (Ace = 11 here; Hand class adjusts for soft/hard)
  get value() {
    if (this.rank === "A") return 11;
    if (["J", "Q", "K"].includes(this.rank)) return 10;
    return parseInt(this.rank, 10);
  }
  get isRed() {
    return this.suit === "♥" || this.suit === "♦";
  }
}

/* ====================== DECK ====================== */
class Deck {
  constructor(numDecks = 6) {
    this.numDecks = numDecks;
    this.cards = [];
    this.build();
    this.shuffle();
  }
  build() {
    const ranks = [
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "10",
      "J",
      "Q",
      "K",
      "A",
    ];
    const suits = ["♠", "♥", "♦", "♣"];
    this.cards = [];
    for (let d = 0; d < this.numDecks; d++) {
      for (const s of suits) {
        for (const r of ranks) {
          this.cards.push(new Card(r, s));
        }
      }
    }
  }
  // Fisher-Yates shuffle
  shuffle() {
    for (let i = this.cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
    }
  }
  draw() {
    if (this.cards.length === 0) {
      this.build();
      this.shuffle();
    }
    return this.cards.pop();
  }
  needsReshuffle() {
    // Reshuffle when deck is below ~25% (standard practice for casinos)
    return this.cards.length < this.numDecks * 52 * 0.25;
  }
}

/* ====================== HAND ====================== */
class Hand {
  constructor(bet = 0) {
    this.cards = [];
    this.bet = bet;
    this.isDoubled = false;
    this.isSplit = false;
    this.isStood = false;
    this.isBust = false;
    this.result = null; // 'win','lose','push','blackjack'
    this.insuranceBet = 0;
  }
  addCard(card) {
    this.cards.push(card);
    this.evaluate();
  }
  // Compute best total accounting for multiple aces
  evaluate() {
    let total = 0;
    let aces = 0;
    for (const c of this.cards) {
      total += c.value;
      if (c.rank === "A") aces++;
    }
    // Reduce aces from 11 to 1 while busting
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    this.total = total;
    this.isSoft = aces > 0; // at least one ace still counted as 11
    this.isBust = total > 21;
    return total;
  }
  isBlackjack() {
    return this.cards.length === 2 && this.total === 21 && !this.isSplit;
  }
  canSplit() {
    return (
      this.cards.length === 2 && this.cards[0].value === this.cards[1].value
    );
  }
  canDouble() {
    return this.cards.length === 2 && !this.isDoubled;
  }
}

/* ====================== PLAYER ====================== */
class Player {
  constructor(bankroll = 1000) {
    this.bankroll = bankroll;
    this.hands = [];
    this.wins = 0;
    this.losses = 0;
    this.pushes = 0;
    this.blackjacks = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.handsPlayed = 0;
  }
}

/* ====================== BLACKJACK GAME ====================== */
class BlackjackGame {
  constructor() {
    this.deck = new Deck(6);
    this.player = new Player(1000);
    this.dealerHand = new Hand();
    this.currentHandIndex = 0;
    this.currentBet = 0;
    this.gameState = "betting"; // betting, playerTurn, dealerTurn, roundOver
    this.insuranceTaken = false;
    this.history = [];
    this.soundOn = true;

    this.cacheDOM();
    this.bindEvents();
    this.loadGame();
    this.updateUI();
  }

  cacheDOM() {
    this.dom = {
      bankroll: document.getElementById("bankroll"),
      currentBet: document.getElementById("currentBet"),
      wins: document.getElementById("wins"),
      losses: document.getElementById("losses"),
      streak: document.getElementById("streak"),
      dealerCards: document.getElementById("dealerCards"),
      dealerScore: document.getElementById("dealerScore"),
      playerHands: document.getElementById("playerHands"),
      message: document.getElementById("message"),
      historyList: document.getElementById("historyList"),
      betControls: document.getElementById("betControls"),
      actionControls: document.getElementById("actionControls"),
      hitBtn: document.getElementById("hitBtn"),
      standBtn: document.getElementById("standBtn"),
      doubleBtn: document.getElementById("doubleBtn"),
      splitBtn: document.getElementById("splitBtn"),
      insuranceBtn: document.getElementById("insuranceBtn"),
      dealBtn: document.getElementById("dealBtn"),
      clearBet: document.getElementById("clearBet"),
      soundToggle: document.getElementById("soundToggle"),
      statsToggle: document.getElementById("statsToggle"),
      statsOverlay: document.getElementById("statsOverlay"),
      closeStats: document.getElementById("closeStats"),
      resetGame: document.getElementById("resetGame"),
      deckPile: document.getElementById("deckPile"),
      confetti: document.getElementById("confetti"),
      statHands: document.getElementById("statHands"),
      statWins: document.getElementById("statWins"),
      statLosses: document.getElementById("statLosses"),
      statPushes: document.getElementById("statPushes"),
      statBJ: document.getElementById("statBJ"),
      statBestStreak: document.getElementById("statBestStreak"),
    };
  }

  bindEvents() {
    document.querySelectorAll(".chip[data-chip]").forEach((btn) => {
      btn.addEventListener("click", () =>
        this.placeBet(parseInt(btn.dataset.chip, 10)),
      );
    });
    this.dom.clearBet.addEventListener("click", () => this.clearBet());
    this.dom.dealBtn.addEventListener("click", () => this.deal());
    this.dom.hitBtn.addEventListener("click", () => this.hit());
    this.dom.standBtn.addEventListener("click", () => this.stand());
    this.dom.doubleBtn.addEventListener("click", () => this.doubleDown());
    this.dom.splitBtn.addEventListener("click", () => this.split());
    this.dom.insuranceBtn.addEventListener("click", () => this.takeInsurance());
    this.dom.soundToggle.addEventListener("click", () => this.toggleSound());
    this.dom.statsToggle.addEventListener("click", () => this.openStats());
    this.dom.closeStats.addEventListener("click", () => this.closeStats());
    this.dom.resetGame.addEventListener("click", () => this.resetBankroll());

    document.addEventListener("keydown", (e) => {
      if (this.gameState !== "playerTurn") return;
      const key = e.key.toLowerCase();
      if (key === "h") this.hit();
      else if (key === "s") this.stand();
      else if (key === "d") this.doubleDown();
      else if (key === "p") this.split();
    });
  }

  /* ---------------- Betting ---------------- */
  placeBet(amount) {
    if (this.gameState !== "betting") return;
    if (this.currentBet + amount > this.player.bankroll) {
      this.setMessage("Not enough bankroll for that bet!");
      return;
    }
    this.currentBet += amount;
    this.dom.currentBet.textContent = `$${this.currentBet}`;
  }

  clearBet() {
    if (this.gameState !== "betting") return;
    this.currentBet = 0;
    this.dom.currentBet.textContent = `$0`;
  }

  /* ---------------- Deal ---------------- */
  deal() {
    if (this.gameState !== "betting") return;
    if (this.currentBet <= 0) {
      this.setMessage("Place a bet first!");
      return;
    }
    if (this.currentBet > this.player.bankroll) {
      this.setMessage("Bet exceeds bankroll!");
      return;
    }

    // Reshuffle check
    if (this.deck.needsReshuffle()) {
      this.shuffleAnimation();
    }

    // Deduct bet from bankroll up front
    this.player.bankroll -= this.currentBet;

    // Reset state
    this.dealerHand = new Hand();
    const playerHand = new Hand(this.currentBet);
    this.player.hands = [playerHand];
    this.currentHandIndex = 0;
    this.insuranceTaken = false;
    this.insuranceBet = 0;

    this.dom.dealerCards.innerHTML = "";
    this.dom.playerHands.innerHTML = "";
    this.dom.dealerScore.textContent = "";

    // Deal sequence: player, dealer, player, dealer(hidden)
    const sequence = [
      () => playerHand.addCard(this.deck.draw()),
      () => this.dealerHand.addCard(this.deck.draw()),
      () => playerHand.addCard(this.deck.draw()),
      () => {
        const c = this.deck.draw();
        c.hidden = true;
        this.dealerHand.addCard(c);
      },
    ];

    let i = 0;
    const dealNext = () => {
      if (i < sequence.length) {
        sequence[i]();
        this.renderTable();
        this.playSound("deal");
        i++;
        setTimeout(dealNext, 300);
      } else {
        this.afterInitialDeal(playerHand);
      }
    };

    this.gameState = "dealing";
    this.dom.betControls.style.display = "none";
    this.dom.actionControls.style.display = "flex";
    this.setActionButtons({
      hit: false,
      stand: false,
      double: false,
      split: false,
      insurance: false,
    });
    this.setMessage("Dealing...");
    dealNext();
  }

  afterInitialDeal(playerHand) {
    this.gameState = "playerTurn";

    const dealerUpcard = this.dealerHand.cards[0];
    const playerBJ = playerHand.isBlackjack();
    const dealerShowsAce = dealerUpcard.rank === "A";

    // Offer insurance
    if (dealerShowsAce && this.player.bankroll >= this.currentBet / 2) {
      this.dom.insuranceBtn.disabled = false;
    } else {
      this.dom.insuranceBtn.disabled = true;
    }

    // Check for dealer blackjack possibility / player blackjack
    const dealerUpcardIsTen = dealerUpcard.value === 10;

    if (playerBJ) {
      // Player has blackjack - check dealer's hidden card
      if (dealerShowsAce || dealerUpcardIsTen) {
        // Need to peek at dealer hand for blackjack
        this.gameState = "playerTurn";
        this.setMessage("Player Blackjack! Checking dealer...");
        this.setActionButtons({
          hit: false,
          stand: false,
          double: false,
          split: false,
          insurance:
            dealerShowsAce && this.player.bankroll >= this.currentBet / 2,
        });
        if (!dealerShowsAce) {
          // resolve immediately if dealer can't have insurance scenario but might have BJ with 10 upcard
          setTimeout(() => this.resolveBlackjackChecks(), 600);
        }
        // if dealer shows ace, wait for insurance decision via standard flow but auto-stand player since BJ
        if (dealerShowsAce) {
          this.dom.actionControls
            .querySelectorAll(".action-btn:not(.insurance)")
            .forEach((b) => (b.disabled = true));
          // Insurance decision happens, then resolve
          this._pendingBlackjackResolve = true;
        }
      } else {
        // Dealer cannot have blackjack - resolve immediately
        this.resolveBlackjackChecks();
      }
      return;
    }

    // Normal turn start
    this.updateActionAvailability();
    this.renderTable();
    this.setMessage(
      dealerShowsAce
        ? "Dealer shows Ace - Insurance available."
        : "Your turn: Hit, Stand, Double, or Split.",
    );
  }

  /* ---------------- Insurance ---------------- */
  takeInsurance() {
    if (this.gameState !== "playerTurn") return;
    if (this.dom.insuranceBtn.disabled) return;
    const insuranceAmount = this.currentBet / 2;
    if (this.player.bankroll < insuranceAmount) {
      this.setMessage("Not enough bankroll for insurance.");
      return;
    }
    this.player.bankroll -= insuranceAmount;
    this.insuranceTaken = true;
    this.insuranceBet = insuranceAmount;
    this.dom.insuranceBtn.disabled = true;
    this.setMessage("Insurance placed.");
    this.playSound("chip");

    if (this._pendingBlackjackResolve) {
      this._pendingBlackjackResolve = false;
      setTimeout(() => this.resolveBlackjackChecks(), 400);
    } else {
      // Reveal dealer hole card to check for dealer blackjack immediately
      this.checkDealerBlackjackAfterInsurance();
    }
    this.updateUI();
  }

  checkDealerBlackjackAfterInsurance() {
    const dealerBJ = this.dealerHand.isBlackjack();
    this.revealDealerHole();
    if (dealerBJ) {
      this.endRoundDealerBlackjack();
    } else {
      this.setMessage(
        "No dealer blackjack. Insurance lost. Continue your turn.",
      );
      this.dom.actionControls.querySelectorAll(".action-btn").forEach((b) => {
        if (b.id !== "insuranceBtn") b.disabled = false;
      });
      this.updateActionAvailability();
    }
  }

  /* Resolve case where player has blackjack */
  resolveBlackjackChecks() {
    const dealerBJ = this.dealerHand.isBlackjack();
    this.revealDealerHole();
    const playerHand = this.player.hands[0];

    if (dealerBJ) {
      playerHand.result = "push";
      this.setMessage("Both have Blackjack - Push!");
      this.player.pushes++;
    } else {
      playerHand.result = "blackjack";
      const winnings = playerHand.bet * 2.5; // 3:2 payout + original bet returned
      this.player.bankroll += winnings;
      this.setMessage("Blackjack! You win 3:2!");
      this.player.wins++;
      this.player.blackjacks++;
      this.fireConfetti();
      this.playSound("win");
    }

    // Insurance payout if applicable
    if (this.insuranceTaken) {
      if (dealerBJ) {
        this.player.bankroll += this.insuranceBet * 3; // 2:1 payout + return bet
        this.setMessage((prev) => prev);
      }
    }

    this.gameState = "roundOver";
    this.renderTable();
    this.finishRound();
  }

  endRoundDealerBlackjack() {
    // Used when player did NOT have blackjack but dealer does
    const playerHand = this.player.hands[this.currentHandIndex];
    for (const hand of this.player.hands) {
      if (hand.isBlackjack()) {
        hand.result = "push";
        this.player.pushes++;
        this.player.bankroll += hand.bet;
      } else {
        hand.result = "lose";
        this.player.losses++;
      }
    }
    if (this.insuranceTaken) {
      this.player.bankroll += this.insuranceBet * 3;
    }
    this.setMessage("Dealer has Blackjack!");
    this.gameState = "roundOver";
    this.renderTable();
    this.finishRound();
  }

  /* ---------------- Player Actions ---------------- */
  get currentHand() {
    return this.player.hands[this.currentHandIndex];
  }

  hit() {
    if (this.gameState !== "playerTurn") return;
    const hand = this.currentHand;
    hand.addCard(this.deck.draw());
    this.playSound("deal");
    this.renderTable();

    if (hand.isBust) {
      hand.result = "lose";
      this.player.losses++;
      this.advanceHand();
    } else if (hand.total === 21) {
      this.stand();
    } else {
      this.updateActionAvailability();
    }
  }

  stand() {
    if (this.gameState !== "playerTurn") return;
    this.currentHand.isStood = true;
    this.advanceHand();
  }

  doubleDown() {
    if (this.gameState !== "playerTurn") return;
    const hand = this.currentHand;
    if (!hand.canDouble()) return;
    if (this.player.bankroll < hand.bet) {
      this.setMessage("Not enough bankroll to double down!");
      return;
    }
    this.player.bankroll -= hand.bet;
    hand.bet *= 2;
    hand.isDoubled = true;
    hand.addCard(this.deck.draw());
    this.playSound("deal");
    this.renderTable();
    this.updateUI();

    if (hand.isBust) {
      hand.result = "lose";
      this.player.losses++;
    } else {
      hand.isStood = true;
    }
    this.advanceHand();
  }

  split() {
    if (this.gameState !== "playerTurn") return;
    const hand = this.currentHand;
    if (!hand.canSplit()) return;
    if (this.player.bankroll < hand.bet) {
      this.setMessage("Not enough bankroll to split!");
      return;
    }

    this.player.bankroll -= hand.bet;

    const newHand = new Hand(hand.bet);
    newHand.isSplit = true;
    hand.isSplit = true;

    // Move second card to new hand
    const movedCard = hand.cards.pop();
    newHand.addCard(movedCard);
    hand.evaluate();

    // Deal one new card to each hand
    hand.addCard(this.deck.draw());
    newHand.addCard(this.deck.draw());

    // Insert new hand right after current
    this.player.hands.splice(this.currentHandIndex + 1, 0, newHand);

    this.playSound("deal");
    this.renderTable();
    this.updateUI();
    this.updateActionAvailability();
    this.setMessage("Hand split! Playing first hand.");

    // Special rule: split aces only get one card each (handled below)
    if (hand.cards[0].rank === "A") {
      // both new hands get exactly one card then auto-stand
      hand.isStood = true;
      newHand.isStood = true;
      this.advanceHand();
    }
  }

  /* Move to next hand or to dealer's turn */
  advanceHand() {
    this.currentHandIndex++;
    if (this.currentHandIndex < this.player.hands.length) {
      this.renderTable();
      this.updateActionAvailability();
      this.setMessage(
        `Playing hand ${this.currentHandIndex + 1} of ${this.player.hands.length}`,
      );
    } else {
      this.dealerTurn();
    }
  }

  /* ---------------- Dealer Turn ---------------- */
  dealerTurn() {
    this.gameState = "dealerTurn";
    this.setActionButtons({
      hit: false,
      stand: false,
      double: false,
      split: false,
      insurance: false,
    });
    this.revealDealerHole();
    this.renderTable();

    // If all player hands busted, no need for dealer to draw further (but still reveal)
    const allBusted = this.player.hands.every((h) => h.isBust);

    const playDealer = () => {
      const dealerVal = this.dealerHand.total;
      const dealerSoft = this.dealerHand.isSoft;

      if (allBusted) {
        this.finishRound();
        return;
      }

      // Dealer hits until 17+, stands on all 17 (including soft 17)
      if (dealerVal < 17) {
        setTimeout(() => {
          this.dealerHand.addCard(this.deck.draw());
          this.playSound("deal");
          this.renderTable();
          playDealer();
        }, 700);
      } else {
        setTimeout(() => this.resolveRound(), 500);
      }
    };

    setTimeout(playDealer, 600);
  }

  revealDealerHole() {
    this.dealerHand.cards.forEach((c) => (c.hidden = false));
  }

  /* ---------------- Resolve Round ---------------- */
  resolveRound() {
    const dealerHand = this.dealerHand;
    const dealerBust = dealerHand.isBust;
    const dealerVal = dealerHand.total;

    for (const hand of this.player.hands) {
      if (hand.result) continue; // already resolved (bust)

      if (hand.isBlackjack() && !hand.isSplit) {
        // shouldn't normally reach here post-deal, but handle anyway
        hand.result = "blackjack";
        this.player.bankroll += hand.bet * 2.5;
        this.player.wins++;
        this.player.blackjacks++;
        continue;
      }

      if (dealerBust) {
        hand.result = "win";
        this.player.bankroll += hand.bet * 2;
        this.player.wins++;
      } else if (hand.total > dealerVal) {
        hand.result = "win";
        this.player.bankroll += hand.bet * 2;
        this.player.wins++;
      } else if (hand.total < dealerVal) {
        hand.result = "lose";
        this.player.losses++;
      } else {
        hand.result = "push";
        this.player.bankroll += hand.bet;
        this.player.pushes++;
      }
    }

    this.gameState = "roundOver";
    this.renderTable();
    this.finishRound();
  }

  /* ---------------- Finish Round (common cleanup) ---------------- */
  finishRound() {
    // Update streak based on overall round outcome
    let roundWin = false,
      roundLose = false;
    let totalNet = 0;
    for (const hand of this.player.hands) {
      this.player.handsPlayed++;
      if (hand.result === "win") roundWin = true;
      if (hand.result === "lose") roundLose = true;
      if (hand.result === "blackjack") roundWin = true;
    }

    if (roundWin && !roundLose) {
      this.player.streak++;
      this.player.bestStreak = Math.max(
        this.player.bestStreak,
        this.player.streak,
      );
    } else if (roundLose) {
      this.player.streak = 0;
    }

    // Add to history
    const summary = this.player.hands
      .map((h, idx) => {
        const label = this.player.hands.length > 1 ? `Hand ${idx + 1}: ` : "";
        let resultText;
        switch (h.result) {
          case "win":
            resultText = `Won $${h.bet}`;
            break;
          case "blackjack":
            resultText = `Blackjack! Won $${(h.bet * 1.5).toFixed(0)}`;
            break;
          case "lose":
            resultText = `Lost $${h.bet}`;
            break;
          case "push":
            resultText = `Push`;
            break;
          default:
            resultText = "—";
        }
        return label + resultText + ` (${h.total})`;
      })
      .join(" | ");

    this.addHistory(summary, this.player.hands);

    // Final message
    const messages = this.player.hands.map((h, idx) => {
      switch (h.result) {
        case "win":
          return `Hand ${idx + 1}: Win!`;
        case "blackjack":
          return `Hand ${idx + 1}: Blackjack!`;
        case "lose":
          return `Hand ${idx + 1}: Lose`;
        case "push":
          return `Hand ${idx + 1}: Push`;
        default:
          return "";
      }
    });
    this.setMessage(messages.join("  |  "));

    if (this.player.hands.some((h) => h.result === "lose"))
      this.playSound("lose");
    else this.playSound("win");

    this.renderTable();
    this.prepareNextRound();
    this.saveGame();
    this.updateUI();
  }

  prepareNextRound() {
    this.gameState = "betting";
    this.currentBet = 0;
    this.dom.currentBet.textContent = "$0";
    this.dom.betControls.style.display = "flex";
    this.dom.actionControls.style.display = "flex";
    this.setActionButtons({
      hit: false,
      stand: false,
      double: false,
      split: false,
      insurance: false,
    });
    this.dom.insuranceBtn.disabled = true;

    if (this.player.bankroll <= 0) {
      this.setMessage("Bankroll depleted! Reset to continue.");
    }
  }

  addHistory(summary, hands) {
    const totalBet = hands.reduce((s, h) => s + h.bet, 0);
    let cls = "push";
    if (hands.some((h) => h.result === "win" || h.result === "blackjack"))
      cls = "win";
    if (hands.every((h) => h.result === "lose")) cls = "lose";

    this.history.unshift({ summary, cls });
    if (this.history.length > 30) this.history.pop();
    this.renderHistory();
  }

  renderHistory() {
    this.dom.historyList.innerHTML = "";
    for (const item of this.history) {
      const li = document.createElement("li");
      li.className = item.cls;
      li.textContent = item.summary;
      this.dom.historyList.appendChild(li);
    }
  }

  /* ---------------- Action Button Availability ---------------- */
  updateActionAvailability() {
    const hand = this.currentHand;
    const canDouble = hand.canDouble() && this.player.bankroll >= hand.bet;
    const canSplit =
      hand.canSplit() &&
      this.player.bankroll >= hand.bet &&
      this.player.hands.length < 4;
    this.setActionButtons({
      hit: true,
      stand: true,
      double: canDouble,
      split: canSplit,
      insurance: !this.dom.insuranceBtn.disabled,
    });
  }

  setActionButtons({ hit, stand, double, split, insurance }) {
    this.dom.hitBtn.disabled = !hit;
    this.dom.standBtn.disabled = !stand;
    this.dom.doubleBtn.disabled = !double;
    this.dom.splitBtn.disabled = !split;
    if (insurance !== undefined) this.dom.insuranceBtn.disabled = !insurance;
  }

  /* ---------------- Rendering ---------------- */
  renderTable() {
    // Dealer
    this.dom.dealerCards.innerHTML = "";
    for (const card of this.dealerHand.cards) {
      this.dom.dealerCards.appendChild(this.createCardEl(card));
    }
    if (this.dealerHand.cards.some((c) => c.hidden)) {
      this.dom.dealerScore.textContent = "";
    } else {
      this.dom.dealerScore.textContent = `(${this.dealerHand.total}${this.dealerHand.isSoft ? " soft" : ""})`;
    }

    // Player hands
    this.dom.playerHands.innerHTML = "";
    const row = document.createElement("div");
    row.className = "player-hands-row";

    this.player.hands.forEach((hand, idx) => {
      const group = document.createElement("div");
      group.className = "player-hand-group";
      if (
        this.gameState === "playerTurn" &&
        idx === this.currentHandIndex &&
        this.player.hands.length > 0
      ) {
        group.classList.add("active-hand");
      }

      const label = document.createElement("div");
      label.className = "area-label";
      label.textContent =
        this.player.hands.length > 1 ? `Hand ${idx + 1}` : "Player";
      const scoreSpan = document.createElement("span");
      scoreSpan.className = "score";
      scoreSpan.textContent = `(${hand.total}${hand.isSoft ? " soft" : ""}${hand.isBust ? " BUST" : ""})`;
      label.appendChild(scoreSpan);

      const cardsDiv = document.createElement("div");
      cardsDiv.className = "cards";
      for (const card of hand.cards) {
        cardsDiv.appendChild(this.createCardEl(card));
      }

      const betDiv = document.createElement("div");
      betDiv.className = "hand-bet";
      betDiv.textContent = `Bet: $${hand.bet}`;

      const resultDiv = document.createElement("div");
      resultDiv.className = "hand-result";
      if (hand.result) {
        const map = {
          win: "WIN",
          blackjack: "BLACKJACK!",
          lose: "LOSE",
          push: "PUSH",
        };
        resultDiv.textContent = map[hand.result] || "";
        resultDiv.style.color =
          hand.result === "lose"
            ? "#ff6b6b"
            : hand.result === "push"
              ? "#d4af37"
              : "#5ee87a";
      }

      group.appendChild(label);
      group.appendChild(cardsDiv);
      group.appendChild(betDiv);
      group.appendChild(resultDiv);
      row.appendChild(group);
    });

    this.dom.playerHands.appendChild(row);
  }

  createCardEl(card) {
    const div = document.createElement("div");
    if (card.hidden) {
      div.className = "card back";
      return div;
    }
    div.className = "card" + (card.isRed ? " red" : "");
    const top = document.createElement("div");
    top.className = "top";
    top.textContent = `${card.rank}${card.suit}`;
    const center = document.createElement("div");
    center.className = "center";
    center.textContent = card.suit;
    const bottom = document.createElement("div");
    bottom.className = "bottom";
    bottom.textContent = `${card.rank}${card.suit}`;
    div.appendChild(top);
    div.appendChild(center);
    div.appendChild(bottom);
    return div;
  }

  /* ---------------- UI Updates ---------------- */
  updateUI() {
    this.dom.bankroll.textContent = `$${this.player.bankroll.toFixed(0)}`;
    this.dom.wins.textContent = this.player.wins;
    this.dom.losses.textContent = this.player.losses;
    this.dom.streak.textContent = this.player.streak;
    this.dom.currentBet.textContent = `$${this.currentBet}`;

    this.dom.statHands.textContent = this.player.handsPlayed;
    this.dom.statWins.textContent = this.player.wins;
    this.dom.statLosses.textContent = this.player.losses;
    this.dom.statPushes.textContent = this.player.pushes;
    this.dom.statBJ.textContent = this.player.blackjacks;
    this.dom.statBestStreak.textContent = this.player.bestStreak;
  }

  setMessage(msg) {
    if (typeof msg === "function") return;
    this.dom.message.textContent = msg;
  }

  /* ---------------- Shuffle Animation ---------------- */
  shuffleAnimation() {
    this.dom.deckPile.classList.add("shuffling");
    this.deck.build();
    this.deck.shuffle();
    setTimeout(() => this.dom.deckPile.classList.remove("shuffling"), 600);
  }

  /* ---------------- Sound ---------------- */
  toggleSound() {
    this.soundOn = !this.soundOn;
    this.dom.soundToggle.textContent = this.soundOn ? "🔊" : "🔇";
    this.saveGame();
  }

  playSound(type) {
    if (!this.soundOn) return;
    try {
      const ctx =
        this._audioCtx ||
        (this._audioCtx = new (
          window.AudioContext || window.webkitAudioContext
        )());
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      let freq = 440,
        duration = 0.08;
      if (type === "deal") {
        freq = 600;
        duration = 0.05;
      } else if (type === "win") {
        freq = 880;
        duration = 0.15;
      } else if (type === "lose") {
        freq = 220;
        duration = 0.2;
      } else if (type === "chip") {
        freq = 1000;
        duration = 0.04;
      }
      osc.frequency.value = freq;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {
      /* audio not supported */
    }
  }

  /* ---------------- Confetti ---------------- */
  fireConfetti() {
    const colors = ["#d4af37", "#ff4d4d", "#4dff88", "#4da6ff", "#ffffff"];
    for (let i = 0; i < 60; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      piece.style.left = Math.random() * 100 + "vw";
      piece.style.background =
        colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDuration = 2 + Math.random() * 2 + "s";
      piece.style.opacity = String(0.7 + Math.random() * 0.3);
      this.dom.confetti.appendChild(piece);
      setTimeout(() => piece.remove(), 4000);
    }
  }

  /* ---------------- Stats Overlay ---------------- */
  openStats() {
    this.dom.statsOverlay.classList.add("show");
  }
  closeStats() {
    this.dom.statsOverlay.classList.remove("show");
  }

  resetBankroll() {
    this.player = new Player(1000);
    this.history = [];
    this.renderHistory();
    this.gameState = "betting";
    this.currentBet = 0;
    this.dealerHand = new Hand();
    this.dom.dealerCards.innerHTML = "";
    this.dom.playerHands.innerHTML = "";
    this.dom.dealerScore.textContent = "";
    this.dom.betControls.style.display = "flex";
    this.setActionButtons({
      hit: false,
      stand: false,
      double: false,
      split: false,
      insurance: false,
    });
    this.setMessage("Bankroll reset to $1000. Place your bet!");
    this.updateUI();
    this.saveGame();
    this.closeStats();
  }

  /* ---------------- Persistence ---------------- */
  saveGame() {
    const data = {
      bankroll: this.player.bankroll,
      wins: this.player.wins,
      losses: this.player.losses,
      pushes: this.player.pushes,
      blackjacks: this.player.blackjacks,
      streak: this.player.streak,
      bestStreak: this.player.bestStreak,
      handsPlayed: this.player.handsPlayed,
      soundOn: this.soundOn,
      history: this.history,
    };
    try {
      localStorage.setItem("blackjack_save", JSON.stringify(data));
    } catch (e) {
      /* storage unavailable */
    }
  }

  loadGame() {
    try {
      const raw = localStorage.getItem("blackjack_save");
      if (!raw) return;
      const data = JSON.parse(raw);
      this.player.bankroll = data.bankroll ?? 1000;
      this.player.wins = data.wins ?? 0;
      this.player.losses = data.losses ?? 0;
      this.player.pushes = data.pushes ?? 0;
      this.player.blackjacks = data.blackjacks ?? 0;
      this.player.streak = data.streak ?? 0;
      this.player.bestStreak = data.bestStreak ?? 0;
      this.player.handsPlayed = data.handsPlayed ?? 0;
      this.soundOn = data.soundOn ?? true;
      this.history = data.history ?? [];
      this.dom.soundToggle.textContent = this.soundOn ? "🔊" : "🔇";
      this.renderHistory();
    } catch (e) {
      /* ignore corrupt save */
    }
  }
}

/* ====================== INIT ====================== */
document.addEventListener("DOMContentLoaded", () => {
  window.game = new BlackjackGame();
});
