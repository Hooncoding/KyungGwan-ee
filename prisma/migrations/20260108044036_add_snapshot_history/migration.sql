-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_post_snapshots" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "boardId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT,
    "date" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isNew" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "post_snapshots_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "board_urls" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_post_snapshots" ("boardId", "createdAt", "date", "id", "title", "url") SELECT "boardId", "createdAt", "date", "id", "title", "url" FROM "post_snapshots";
DROP TABLE "post_snapshots";
ALTER TABLE "new_post_snapshots" RENAME TO "post_snapshots";
CREATE INDEX "post_snapshots_boardId_idx" ON "post_snapshots"("boardId");
CREATE INDEX "post_snapshots_boardId_title_idx" ON "post_snapshots"("boardId", "title");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
