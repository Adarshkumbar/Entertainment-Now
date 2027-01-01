import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  addDoc,
  query,
  where,
  orderBy,
  runTransaction,
} from "firebase/firestore";

const projectId = "demo-entertainmentnow";
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080").split(":");

const testEnv = await initializeTestEnvironment({
  projectId,
  firestore: {
    host,
    port: Number(port),
    rules: readFileSync("firestore.rules", "utf8"),
  },
});

const alice = testEnv.authenticatedContext("alice").firestore();
const bob = testEnv.authenticatedContext("bob").firestore();
const anon = testEnv.unauthenticatedContext().firestore();

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`PASS  ${name}`);
    passed += 1;
  } catch (error) {
    console.error(`FAIL  ${name}\n      ${error.message}`);
    failed += 1;
  }
}

function libDoc(overrides = {}) {
  return {
    mediaType: "movie",
    tmdbId: 550,
    title: "Fight Club",
    posterPath: "/poster.jpg",
    releaseDate: "1999-10-15",
    voteAverage: 8.4,
    status: "watchlist",
    favorite: false,
    liked: false,
    rating: null,
    note: "",
    tags: [],
    addedAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function tvProgressDoc(overrides = {}) {
  return {
    mediaType: "tv",
    tmdbId: 1399,
    mediaKey: "tv_1399",
    title: "Game of Thrones",
    posterPath: "/poster.jpg",
    voteAverage: 8.4,
    releaseDate: "2011-04-17",
    watchedEpisodes: { s1e1: true, s1e2: true },
    watchedCount: 2,
    updatedAt: new Date(),
    ...overrides,
  };
}

function reviewDoc(overrides = {}) {
  return {
    uid: "alice",
    mediaType: "movie",
    tmdbId: 550,
    mediaKey: "movie_550",
    title: "Fight Club",
    body: "Great film.",
    rating: 8.5,
    containsSpoilers: false,
    upvoteCount: 0,
    downvoteCount: 0,
    score: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function commentDoc(overrides = {}) {
  return {
    uid: "alice",
    author: { uid: "alice", displayName: "Alice", photoURL: null },
    body: "Nice.",
    containsSpoilers: false,
    parentId: null,
    createdAt: new Date(),
    ...overrides,
  };
}

await testEnv.clearFirestore();

await test("anonymous cannot read a private profile", async () => {
  await assertFails(getDoc(doc(anon, "users/alice")));
});

await test("owner can create and read own private profile", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "users/alice"), { displayName: "Alice", isPublic: false })
  );
  await assertSucceeds(getDoc(doc(alice, "users/alice")));
});

await test("other users cannot read a private profile", async () => {
  await assertFails(getDoc(doc(bob, "users/alice")));
});

await test("public profile is readable by other users", async () => {
  await assertSucceeds(updateDoc(doc(alice, "users/alice"), { isPublic: true }));
  await assertSucceeds(getDoc(doc(bob, "users/alice")));
});

await test("owner can create a valid library entry", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "users/alice/library/movie_550"), libDoc())
  );
});

await test("library entry is readable via a public profile", async () => {
  await assertSucceeds(getDoc(doc(bob, "users/alice/library/movie_550")));
});

await test("non-owner cannot write another user's library", async () => {
  await assertFails(
    setDoc(doc(bob, "users/alice/library/movie_551"), libDoc({ tmdbId: 551 }))
  );
});

await test("invalid rating 9.3 is rejected", async () => {
  await assertFails(
    setDoc(
      doc(alice, "users/alice/library/movie_901"),
      libDoc({ tmdbId: 901, rating: 9.3 })
    )
  );
});

await test("invalid rating 0 is rejected", async () => {
  await assertFails(
    setDoc(
      doc(alice, "users/alice/library/movie_902"),
      libDoc({ tmdbId: 902, rating: 0 })
    )
  );
});

await test("invalid rating 10.5 is rejected", async () => {
  await assertFails(
    setDoc(
      doc(alice, "users/alice/library/movie_903"),
      libDoc({ tmdbId: 903, rating: 10.5 })
    )
  );
});

await test("half-point ratings 0.5 and 10 are accepted", async () => {
  await assertSucceeds(
    setDoc(
      doc(alice, "users/alice/library/movie_904"),
      libDoc({ tmdbId: 904, rating: 0.5 })
    )
  );
  await assertSucceeds(
    setDoc(
      doc(alice, "users/alice/library/movie_905"),
      libDoc({ tmdbId: 905, rating: 10 })
    )
  );
});

await test("string tmdbId is rejected", async () => {
  await assertFails(
    setDoc(
      doc(alice, "users/alice/library/movie_906"),
      libDoc({ tmdbId: "906" })
    )
  );
});

await test("invalid status is rejected", async () => {
  await assertFails(
    setDoc(
      doc(alice, "users/alice/library/movie_907"),
      libDoc({ tmdbId: 907, status: "archived" })
    )
  );
});

await test("owner can create a valid diary entry", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "users/alice/diary/entry1"), {
      mediaType: "movie",
      tmdbId: 550,
      title: "Fight Club",
      watchedOn: new Date("2024-01-01T12:00:00"),
      rewatch: false,
      rating: 8.5,
      review: "Still great.",
      containsSpoilers: false,
      tags: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  );
});

await test("owner can query diary by mediaKey", async () => {
  await assertSucceeds(
    getDocs(
      query(
        collection(alice, "users/alice/diary"),
        where("mediaKey", "==", "movie_550")
      )
    )
  );
  await assertFails(
    getDocs(
      query(
        collection(alice, "users/bob/diary"),
        where("mediaKey", "==", "movie_550")
      )
    )
  );
});

await test("diary entry without a string review is rejected", async () => {
  await assertFails(
    setDoc(doc(alice, "users/alice/diary/entry2"), {
      mediaType: "movie",
      tmdbId: 550,
      review: 123,
    })
  );
});

await test("diary review over 20000 chars is rejected", async () => {
  await assertFails(
    setDoc(doc(alice, "users/alice/diary/entry3"), {
      mediaType: "movie",
      tmdbId: 550,
      review: "x".repeat(20001),
    })
  );
});

await test("anyone can read a public review", async () => {
  await assertSucceeds(setDoc(doc(alice, "reviews/r1"), reviewDoc()));
  await assertSucceeds(getDoc(doc(anon, "reviews/r1")));
});

await test("review cannot impersonate another uid", async () => {
  await assertFails(
    setDoc(doc(bob, "reviews/r2"), reviewDoc({ uid: "alice" }))
  );
});

await test("review with invalid rating is rejected", async () => {
  await assertFails(
    setDoc(doc(alice, "reviews/r3"), reviewDoc({ rating: 9.3 }))
  );
});

await test("non-author cannot update or delete a review", async () => {
  await assertFails(updateDoc(doc(bob, "reviews/r1"), { body: "hacked" }));
  await assertFails(deleteDoc(doc(bob, "reviews/r1")));
});

await test("author can update and delete own review", async () => {
  await assertSucceeds(updateDoc(doc(alice, "reviews/r1"), { body: "Updated." }));
  await assertSucceeds(deleteDoc(doc(alice, "reviews/r1")));
});

await test("owner can upvote a review and update counters atomically", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "reviews/vote1"), reviewDoc({ body: "Vote here." }))
  );

  await assertSucceeds(
    runTransaction(alice, async (transaction) => {
      transaction.set(doc(alice, "reviews/vote1/votes/alice"), {
        uid: "alice",
        value: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      transaction.update(doc(alice, "reviews/vote1"), {
        upvoteCount: 1,
        downvoteCount: 0,
        score: 1,
        updatedAt: new Date(),
      });
    })
  );

  const snapshot = await getDoc(doc(anon, "reviews/vote1"));
  if (snapshot.data().score !== 1) {
    throw new Error("Expected the review score to be 1.");
  }
});

await test("votes are private to their owner", async () => {
  await assertSucceeds(getDoc(doc(alice, "reviews/vote1/votes/alice")));
  await assertFails(getDoc(doc(bob, "reviews/vote1/votes/alice")));
  await assertFails(getDoc(doc(anon, "reviews/vote1/votes/alice")));
});

await test("a voter cannot forge counter values", async () => {
  await assertFails(
    runTransaction(alice, async (transaction) => {
      const vote = await transaction.get(
        doc(alice, "reviews/vote1/votes/alice")
      );
      transaction.set(
        doc(alice, "reviews/vote1/votes/alice"),
        { ...vote.data(), value: -1, updatedAt: new Date() },
        { merge: true }
      );
      transaction.update(doc(alice, "reviews/vote1"), {
        upvoteCount: 0,
        downvoteCount: 1,
        score: 99,
        updatedAt: new Date(),
      });
    })
  );
});

await test("changing a vote moves both counters", async () => {
  await assertSucceeds(
    runTransaction(alice, async (transaction) => {
      const vote = await transaction.get(
        doc(alice, "reviews/vote1/votes/alice")
      );
      transaction.set(
        doc(alice, "reviews/vote1/votes/alice"),
        { ...vote.data(), value: -1, updatedAt: new Date() },
        { merge: true }
      );
      transaction.update(doc(alice, "reviews/vote1"), {
        upvoteCount: 0,
        downvoteCount: 1,
        score: -1,
        updatedAt: new Date(),
      });
    })
  );

  const snapshot = await getDoc(doc(anon, "reviews/vote1"));
  if (snapshot.data().score !== -1) {
    throw new Error("Expected the review score to be -1.");
  }
});

await test("removing a vote resets the counters", async () => {
  await assertSucceeds(
    runTransaction(alice, async (transaction) => {
      transaction.delete(doc(alice, "reviews/vote1/votes/alice"));
      transaction.update(doc(alice, "reviews/vote1"), {
        upvoteCount: 0,
        downvoteCount: 0,
        score: 0,
        updatedAt: new Date(),
      });
    })
  );

  const snapshot = await getDoc(doc(anon, "reviews/vote1"));
  if (snapshot.data().score !== 0) {
    throw new Error("Expected the review score to be 0.");
  }
});

await test("users cannot vote under another uid", async () => {
  await assertFails(
    runTransaction(bob, async (transaction) => {
      transaction.set(doc(bob, "reviews/vote1/votes/alice"), {
        uid: "alice",
        value: 1,
      });
      transaction.update(doc(bob, "reviews/vote1"), {
        upvoteCount: 1,
        downvoteCount: 0,
        score: 1,
      });
    })
  );
});

await test("legacy reviews can be backfilled with zero counters", async () => {
  const legacy = reviewDoc({ body: "Legacy review." });
  delete legacy.upvoteCount;
  delete legacy.downvoteCount;
  delete legacy.score;
  delete legacy.updatedAt;

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "reviews/legacy1"), legacy);
  });

  await assertSucceeds(
    updateDoc(doc(alice, "reviews/legacy1"), {
      upvoteCount: 0,
      downvoteCount: 0,
      score: 0,
      updatedAt: new Date(),
    })
  );
});

await test("author can backfill a legacy review with nonzero counters", async () => {
  const legacy = reviewDoc({ body: "Legacy with votes." });
  delete legacy.score;
  delete legacy.updatedAt;

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "reviews/legacy3"), {
      ...legacy,
      upvoteCount: 7,
      downvoteCount: 2,
    });
  });

  await assertSucceeds(
    updateDoc(doc(alice, "reviews/legacy3"), {
      upvoteCount: 7,
      downvoteCount: 2,
      score: 5,
      updatedAt: new Date(),
    })
  );
  await assertFails(
    updateDoc(doc(alice, "reviews/legacy3"), {
      upvoteCount: 7,
      downvoteCount: 2,
      score: 99,
      updatedAt: new Date(),
    })
  );
  await assertFails(
    updateDoc(doc(bob, "reviews/legacy3"), {
      upvoteCount: 7,
      downvoteCount: 2,
      score: 5,
      updatedAt: new Date(),
    })
  );
});

await test("non-author vote on a legacy review preserves nonzero counters", async () => {
  const legacy = reviewDoc({ body: "Legacy with existing votes." });
  delete legacy.score;
  delete legacy.updatedAt;

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "reviews/legacy4"), {
      ...legacy,
      upvoteCount: 3,
      downvoteCount: 1,
    });
  });

  await assertSucceeds(
    runTransaction(bob, async (transaction) => {
      transaction.set(doc(bob, "reviews/legacy4/votes/bob"), {
        uid: "bob",
        value: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      transaction.update(doc(bob, "reviews/legacy4"), {
        upvoteCount: 4,
        downvoteCount: 1,
        score: 3,
        updatedAt: new Date(),
      });
    })
  );
});

await test("non-author can vote on a legacy review without counter fields", async () => {
  const legacy = reviewDoc({ body: "Legacy vote target." });
  delete legacy.upvoteCount;
  delete legacy.downvoteCount;
  delete legacy.score;
  delete legacy.updatedAt;

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "reviews/legacy2"), legacy);
  });

  await assertSucceeds(
    runTransaction(bob, async (transaction) => {
      transaction.set(doc(bob, "reviews/legacy2/votes/bob"), {
        uid: "bob",
        value: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      transaction.update(doc(bob, "reviews/legacy2"), {
        upvoteCount: 1,
        downvoteCount: 0,
        score: 1,
        updatedAt: new Date(),
      });
    })
  );

  await assertSucceeds(
    runTransaction(bob, async (transaction) => {
      const vote = await transaction.get(doc(bob, "reviews/legacy2/votes/bob"));
      transaction.set(
        doc(bob, "reviews/legacy2/votes/bob"),
        { ...vote.data(), value: -1, updatedAt: new Date() },
        { merge: true }
      );
      transaction.update(doc(bob, "reviews/legacy2"), {
        upvoteCount: 0,
        downvoteCount: 1,
        score: -1,
        updatedAt: new Date(),
      });
    })
  );

  await assertSucceeds(
    runTransaction(bob, async (transaction) => {
      transaction.delete(doc(bob, "reviews/legacy2/votes/bob"));
      transaction.update(doc(bob, "reviews/legacy2"), {
        upvoteCount: 0,
        downvoteCount: 0,
        score: 0,
        updatedAt: new Date(),
      });
    })
  );
});

await test("comments are publicly readable", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "reviews/r4/comments/c1"), commentDoc())
  );
  await assertSucceeds(getDoc(doc(anon, "reviews/r4/comments/c1")));
});

await test("comment cannot impersonate another uid", async () => {
  await assertFails(
    setDoc(doc(bob, "reviews/r4/comments/c2"), commentDoc({ uid: "alice" }))
  );
});

await test("non-author cannot delete a comment", async () => {
  await assertFails(deleteDoc(doc(bob, "reviews/r4/comments/c1")));
});

await test("comment author can delete own comment", async () => {
  await assertSucceeds(deleteDoc(doc(alice, "reviews/r4/comments/c1")));
});

await test("title discussion comments follow the same rules", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "media/movie_550/comments/t1"), commentDoc())
  );
  await assertSucceeds(getDoc(doc(anon, "media/movie_550/comments/t1")));
  await assertFails(
    setDoc(doc(bob, "media/movie_550/comments/t2"), commentDoc({ uid: "alice" }))
  );
  await assertFails(deleteDoc(doc(bob, "media/movie_550/comments/t1")));
});

await test("media aggregate docs are read-only", async () => {
  await assertSucceeds(getDoc(doc(anon, "media/movie_550")));
  await assertFails(setDoc(doc(alice, "media/movie_550"), { score: 10 }));
});

await test("public list is readable and writable only by owner", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "lists/l1"), {
      uid: "alice",
      title: "Favorites",
      isPublic: true,
      isRanked: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  );
  await assertSucceeds(getDoc(doc(bob, "lists/l1")));
  await assertFails(updateDoc(doc(bob, "lists/l1"), { title: "Hacked" }));
});

await test("private list is not readable by others", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "lists/l2"), {
      uid: "alice",
      title: "Private",
      isPublic: false,
      isRanked: false,
    })
  );
  await assertFails(getDoc(doc(bob, "lists/l2")));
  await assertSucceeds(getDoc(doc(alice, "lists/l2")));
});

await test("list items follow the parent list visibility", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "lists/l1/items/movie_550"), {
      tmdbId: 550,
      mediaType: "movie",
      title: "Fight Club",
      order: 1,
    })
  );
  await assertSucceeds(getDoc(doc(bob, "lists/l1/items/movie_550")));
  await assertFails(
    setDoc(doc(bob, "lists/l1/items/movie_551"), { tmdbId: 551 })
  );
  await assertSucceeds(updateDoc(doc(alice, "lists/l1"), { isPublic: false }));
  await assertFails(getDoc(doc(bob, "lists/l1/items/movie_550")));
});

await test("shares enforce owner and item limits", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "shares/s1"), {
      ownerUid: "alice",
      items: [{ tmdbId: 550, mediaType: "movie", title: "Fight Club" }],
      createdAt: new Date(),
    })
  );
  await assertSucceeds(getDoc(doc(anon, "shares/s1")));
  await assertFails(
    setDoc(doc(alice, "shares/s2"), { ownerUid: "bob", items: [] })
  );
  await assertFails(
    setDoc(doc(alice, "shares/s3"), {
      ownerUid: "alice",
      items: Array.from({ length: 11 }, (_, i) => ({ tmdbId: i })),
    })
  );
  await assertFails(deleteDoc(doc(bob, "shares/s1")));
});

await test("legacy list migration allows owner read and delete only", async () => {
  await assertFails(
    setDoc(doc(alice, "users/alice/list/movie_550"), {
      mediaType: "movie",
      tmdbId: 550,
    })
  );
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "users/alice/list/movie_550"), {
      mediaType: "movie",
      tmdbId: 550,
      title: "Fight Club",
    });
  });
  await assertSucceeds(getDocs(collection(alice, "users/alice/list")));
  await assertSucceeds(getDoc(doc(alice, "users/alice/list/movie_550")));
  await assertFails(getDocs(collection(bob, "users/alice/list")));
  await assertFails(getDoc(doc(anon, "users/alice/list/movie_550")));
  await assertFails(deleteDoc(doc(bob, "users/alice/list/movie_550")));
  await assertSucceeds(deleteDoc(doc(alice, "users/alice/list/movie_550")));
});

await test("profile updates validate visibility and text fields", async () => {
  await assertFails(updateDoc(doc(alice, "users/alice"), { isPublic: "yes" }));
  await assertFails(
    updateDoc(doc(alice, "users/alice"), { bio: "x".repeat(2001) })
  );
  await assertSucceeds(
    updateDoc(doc(alice, "users/alice"), { bio: "Short bio." })
  );
});

await test("review updates validate content and protected fields", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "reviews/u1"), reviewDoc({ body: "Original." }))
  );
  await assertFails(updateDoc(doc(alice, "reviews/u1"), { rating: 9.9 }));
  await assertFails(
    updateDoc(doc(alice, "reviews/u1"), { body: "x".repeat(20001) })
  );
  await assertFails(updateDoc(doc(alice, "reviews/u1"), { uid: "bob" }));
  await assertSucceeds(
    updateDoc(doc(alice, "reviews/u1"), { body: "Edited.", rating: 7.5 })
  );
});

await test("comment updates validate content and protected fields", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "reviews/u1/comments/c1"), commentDoc())
  );
  await assertFails(
    updateDoc(doc(alice, "reviews/u1/comments/c1"), { body: "x".repeat(5001) })
  );
  await assertFails(
    updateDoc(doc(alice, "reviews/u1/comments/c1"), { uid: "bob" })
  );
  await assertSucceeds(
    updateDoc(doc(alice, "reviews/u1/comments/c1"), { body: "Edited comment." })
  );
});

await test("diary updates validate tags", async () => {
  await assertSucceeds(
    setDoc(
      doc(alice, "users/alice/diary/d1"),
      libDoc({
        review: "",
        hasReview: false,
        watchedOn: new Date("2024-01-01T12:00:00"),
      })
    )
  );
  await assertFails(
    updateDoc(doc(alice, "users/alice/diary/d1"), {
      tags: Array.from({ length: 11 }, (_, i) => `t${i}`),
    })
  );
  await assertSucceeds(
    updateDoc(doc(alice, "users/alice/diary/d1"), { tags: ["Favorite"] })
  );
});

await test("list and share updates validate payloads", async () => {
  await assertFails(
    updateDoc(doc(alice, "lists/l1"), { title: "x".repeat(121) })
  );
  await assertFails(updateDoc(doc(alice, "lists/l1"), { isPublic: "true" }));
  await assertSucceeds(
    updateDoc(doc(alice, "lists/l1"), { title: "Renamed" })
  );
  await assertFails(
    updateDoc(doc(alice, "shares/s1"), {
      items: Array.from({ length: 11 }, (_, i) => ({ tmdbId: i })),
    })
  );
  await assertFails(updateDoc(doc(alice, "shares/s1"), { ownerUid: "bob" }));
  await assertSucceeds(
    updateDoc(doc(alice, "shares/s1"), {
      items: [{ tmdbId: 550, mediaType: "movie", title: "Fight Club" }],
    })
  );
});

await test("review author can delete votes and comments with their review", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "reviews/cleanup"), reviewDoc())
  );
  await assertSucceeds(
    setDoc(doc(bob, "reviews/cleanup/votes/bob"), {
      uid: "bob",
      value: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  );
  await assertSucceeds(
    setDoc(doc(bob, "reviews/cleanup/comments/bc1"), commentDoc({ uid: "bob" }))
  );
  await assertFails(deleteDoc(doc(bob, "reviews/cleanup")));
  await assertSucceeds(deleteDoc(doc(alice, "reviews/cleanup/votes/bob")));
  await assertSucceeds(deleteDoc(doc(alice, "reviews/cleanup/comments/bc1")));
  await assertSucceeds(deleteDoc(doc(alice, "reviews/cleanup")));
});

await test("profile stats are validated on writes", async () => {
  const validStats = {
    watchlist: 1,
    watched: 2,
    favorites: 3,
    ratings: 4,
    reviews: 5,
    lists: 6,
  };
  await assertSucceeds(
    setDoc(doc(alice, "users/alice"), { isPublic: false, stats: validStats })
  );
  await assertFails(
    updateDoc(doc(alice, "users/alice"), { stats: { ...validStats, extra: 1 } })
  );
  await assertFails(
    updateDoc(doc(alice, "users/alice"), {
      stats: { ...validStats, watchlist: "1" },
    })
  );
  await assertFails(
    updateDoc(doc(alice, "users/alice"), {
      stats: { watchlist: 1 },
    })
  );
});

await test("library and diary updates protect media identity and timestamp", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "users/alice/library/libUpdate"), libDoc())
  );
  await assertFails(
    updateDoc(doc(alice, "users/alice/library/libUpdate"), { tmdbId: 10 })
  );
  await assertFails(
    updateDoc(doc(alice, "users/alice/library/libUpdate"), { mediaType: "tv" })
  );
  await assertSucceeds(
    updateDoc(doc(alice, "users/alice/library/libUpdate"), { status: "watched" })
  );

  await assertSucceeds(
    setDoc(doc(alice, "users/alice/diary/dUpdate"), {
      ...libDoc({ review: "", hasReview: false }),
      watchedOn: new Date("2024-01-01T12:00:00"),
    })
  );
  await assertFails(
    updateDoc(doc(alice, "users/alice/diary/dUpdate"), {
      watchedOn: "2024-01-01",
    })
  );
  await assertFails(
    updateDoc(doc(alice, "users/alice/diary/dUpdate"), { tmdbId: 10 })
  );
  await assertSucceeds(
    updateDoc(doc(alice, "users/alice/diary/dUpdate"), { tags: ["watched"] })
  );
});

await test("library and diary require both a public profile and section visibility", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "users/alice/library/visLib"), libDoc({ tmdbId: 777 }))
  );
  await assertSucceeds(
    setDoc(doc(alice, "users/alice/diary/visEntry"), {
      ...libDoc({ review: "", hasReview: false }),
      watchedOn: new Date("2025-05-01T12:00:00"),
    })
  );

  for (const isPublic of [false, true]) {
    for (const libraryVisible of [false, true]) {
      for (const diaryVisible of [false, true]) {
        await assertSucceeds(
          setDoc(doc(alice, "users/alice"), {
            displayName: "Alice",
            isPublic,
            visibility: {
              library: libraryVisible,
              diary: diaryVisible,
              reviews: true,
              lists: true,
            },
          })
        );

        const allowLibrary = isPublic && libraryVisible;
        const allowDiary = isPublic && diaryVisible;

        for (const db of [bob, anon]) {
          if (allowLibrary) {
            await assertSucceeds(
              getDoc(doc(db, "users/alice/library/visLib"))
            );
            await assertSucceeds(
              getDocs(collection(db, "users/alice/library"))
            );
          } else {
            await assertFails(getDoc(doc(db, "users/alice/library/visLib")));
            await assertFails(
              getDocs(collection(db, "users/alice/library"))
            );
          }

          if (allowDiary) {
            await assertSucceeds(
              getDoc(doc(db, "users/alice/diary/visEntry"))
            );
            await assertSucceeds(
              getDocs(collection(db, "users/alice/diary"))
            );
          } else {
            await assertFails(getDoc(doc(db, "users/alice/diary/visEntry")));
            await assertFails(getDocs(collection(db, "users/alice/diary")));
          }

          if (isPublic) {
            await assertSucceeds(getDoc(doc(db, "users/alice")));
          } else {
            await assertFails(getDoc(doc(db, "users/alice")));
          }
        }

        await assertSucceeds(getDoc(doc(alice, "users/alice")));
        await assertSucceeds(getDoc(doc(alice, "users/alice/library/visLib")));
        await assertSucceeds(getDoc(doc(alice, "users/alice/diary/visEntry")));
        await assertSucceeds(getDocs(collection(alice, "users/alice/library")));
        await assertSucceeds(getDocs(collection(alice, "users/alice/diary")));
      }
    }
  }
});

await test("legacy profiles without visibility keep public library and diary readable", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "users/alice"), { displayName: "Alice", isPublic: true })
  );
  for (const db of [bob, anon]) {
    await assertSucceeds(getDoc(doc(db, "users/alice/library/visLib")));
    await assertSucceeds(getDoc(doc(db, "users/alice/diary/visEntry")));
    await assertSucceeds(getDocs(collection(db, "users/alice/library")));
    await assertSucceeds(getDocs(collection(db, "users/alice/diary")));
  }
});

await test("visibility map is validated and only writable by owner", async () => {
  await assertFails(updateDoc(doc(alice, "users/alice"), { visibility: "public" }));
  await assertFails(updateDoc(doc(alice, "users/alice"), { visibility: { library: "yes" } }));
  await assertFails(updateDoc(doc(alice, "users/alice"), { visibility: { library: null } }));
  await assertFails(updateDoc(doc(alice, "users/alice"), { visibility: { comments: true } }));
  await assertFails(updateDoc(doc(alice, "users/alice"), { visibility: { lists: 1 } }));

  await assertSucceeds(
    setDoc(
      doc(alice, "users/alice"),
      { isPublic: true, visibility: { library: false, reviews: false } },
      { merge: true }
    )
  );
  await assertSucceeds(
    setDoc(
      doc(alice, "users/alice"),
      { visibility: { library: true } },
      { merge: true }
    )
  );
  const updated = await getDoc(doc(alice, "users/alice"));
  if (updated.data().visibility.library !== true || updated.data().visibility.reviews !== false) {
    throw new Error("Partial visibility update did not merge correctly.");
  }

  await assertFails(
    updateDoc(doc(bob, "users/alice"), { visibility: { library: true } })
  );
  await assertFails(updateDoc(doc(bob, "users/alice"), { isPublic: true }));
  await assertFails(updateDoc(doc(bob, "users/alice"), { bio: "Hijacked" }));

  await assertSucceeds(
    setDoc(doc(bob, "users/bob"), {
      displayName: "Bob",
      isPublic: true,
      visibility: { library: false, diary: false, reviews: false, lists: false },
    })
  );
});

await test("profile lists query uses public-only filters and index", async () => {
  await assertSucceeds(
    setDoc(doc(bob, "lists/bobPublic"), {
      uid: "bob",
      title: "Bob Public",
      isPublic: true,
      isRanked: false,
      itemCount: 0,
      createdAt: new Date("2025-01-01T00:00:00"),
      updatedAt: new Date("2025-01-02T00:00:00"),
    })
  );
  await assertSucceeds(
    setDoc(doc(bob, "lists/bobPrivate"), {
      uid: "bob",
      title: "Bob Private",
      isPublic: false,
      isRanked: false,
      itemCount: 0,
      createdAt: new Date("2025-01-01T00:00:00"),
      updatedAt: new Date("2025-01-03T00:00:00"),
    })
  );

  const publicQuery = (db) =>
    query(
      collection(db, "lists"),
      where("uid", "==", "bob"),
      where("isPublic", "==", true),
      orderBy("updatedAt", "desc")
    );

  for (const db of [alice, bob, anon]) {
    const snapshot = await assertSucceeds(getDocs(publicQuery(db)));
    const ids = snapshot.docs.map((entry) => entry.id);
    if (!ids.includes("bobPublic") || ids.includes("bobPrivate")) {
      throw new Error(`Unexpected public lists result: ${ids.join(", ")}`);
    }
  }

  const unfiltered = query(collection(bob, "lists"), where("uid", "==", "bob"));
  await assertSucceeds(getDocs(unfiltered));
  await assertFails(getDocs(query(collection(alice, "lists"), where("uid", "==", "bob"))));
  await assertFails(getDocs(query(collection(anon, "lists"), where("uid", "==", "bob"))));

  await assertSucceeds(deleteDoc(doc(bob, "lists/bobPublic")));
  await assertSucceeds(deleteDoc(doc(bob, "lists/bobPrivate")));
});

await test("profile reviews/lists visibility flags do not block public docs", async () => {
  await assertSucceeds(
    setDoc(doc(alice, "users/alice"), {
      displayName: "Alice",
      isPublic: true,
      visibility: { library: false, diary: false, reviews: false, lists: false },
    })
  );
  await assertSucceeds(
    setDoc(doc(alice, "reviews/visPubReview"), reviewDoc({ body: "Feed review." }))
  );
  await assertSucceeds(
    updateDoc(doc(alice, "lists/l1"), { isPublic: true })
  );

  await assertSucceeds(getDoc(doc(anon, "reviews/visPubReview")));
  await assertSucceeds(getDoc(doc(bob, "reviews/visPubReview")));
  await assertSucceeds(
    getDocs(
      query(
        collection(anon, "reviews"),
        where("uid", "==", "alice"),
        orderBy("createdAt", "desc")
      )
    )
  );
  await assertSucceeds(getDoc(doc(anon, "lists/l1")));
  await assertSucceeds(getDoc(doc(bob, "lists/l1")));
});

await test("tv progress is owner-only and queryable", async () => {
  const ref = doc(alice, "users/alice/tvProgress/tv_1399");
  await assertSucceeds(setDoc(ref, tvProgressDoc()));
  await assertSucceeds(getDoc(ref));
  await assertFails(getDoc(doc(anon, "users/alice/tvProgress/tv_1399")));
  await assertFails(getDoc(doc(bob, "users/alice/tvProgress/tv_1399")));
  await assertFails(setDoc(doc(bob, "users/alice/tvProgress/tv_1399"), tvProgressDoc()));

  await assertSucceeds(
    setDoc(
      doc(alice, "users/alice/tvProgress/tv_1399"),
      tvProgressDoc({
        watchedEpisodes: { s1e1: true, s1e2: true, s1e3: true },
        watchedCount: 3,
        updatedAt: new Date(),
      })
    )
  );

  const owned = await assertSucceeds(
    getDocs(
      query(
        collection(alice, "users/alice/tvProgress"),
        where("mediaType", "==", "tv"),
        orderBy("updatedAt", "desc")
      )
    )
  );
  if (owned.size !== 1) {
    throw new Error(`Expected 1 progress document, got ${owned.size}`);
  }
  await assertFails(getDocs(collection(bob, "users/alice/tvProgress")));
  await assertFails(deleteDoc(doc(bob, "users/alice/tvProgress/tv_1399")));
  await assertSucceeds(deleteDoc(ref));
});

await test("tv progress validates payloads and protected identity", async () => {
  const ref = doc(alice, "users/alice/tvProgress/tv_1400");
  const invalidPayloads = [
    tvProgressDoc({ tmdbId: 1400, mediaKey: "tv_1399" }),
    tvProgressDoc({ tmdbId: 1400, mediaKey: "tv_1400", mediaType: "movie" }),
    tvProgressDoc({ tmdbId: 1400, mediaKey: "tv_1400", watchedCount: 3 }),
    tvProgressDoc({
      tmdbId: 1400,
      mediaKey: "tv_1400",
      watchedEpisodes: { s1e1: false },
      watchedCount: 1,
    }),
    tvProgressDoc({
      tmdbId: 1400,
      mediaKey: "tv_1400",
      watchedEpisodes: { s1e1: "yes" },
      watchedCount: 1,
    }),
  ];
  for (const payload of invalidPayloads) {
    await assertFails(setDoc(ref, payload));
  }

  await assertSucceeds(
    setDoc(
      ref,
      tvProgressDoc({ tmdbId: 1400, mediaKey: "tv_1400" })
    )
  );
  await assertFails(updateDoc(ref, { tmdbId: 1401 }));
  await assertFails(updateDoc(ref, { mediaKey: "tv_1401" }));
  await assertFails(updateDoc(ref, { watchedCount: 1 }));
  await assertSucceeds(deleteDoc(ref));
});

await test("unknown collections are denied", async () => {
  await assertFails(getDoc(doc(alice, "secrets/nope")));
  await assertFails(setDoc(doc(alice, "secrets/nope"), { value: 1 }));
});

console.log(`\n${passed} passed, ${failed} failed`);
await testEnv.cleanup();
if (failed > 0) process.exit(1);
