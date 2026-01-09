-- CreateTable
CREATE TABLE "realtime_board_urls" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastChecked" DATETIME,
    "newPostsCount" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "realtime_board_selectors" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "url" TEXT NOT NULL,
    "postContainer" TEXT NOT NULL,
    "titleSelector" TEXT NOT NULL,
    "dateSelector" TEXT,
    "linkSelector" TEXT,
    "description" TEXT,
    "analyzedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "realtime_board_selectors_url_fkey" FOREIGN KEY ("url") REFERENCES "realtime_board_urls" ("url") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "realtime_post_snapshots" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "boardId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT,
    "date" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isNew" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "realtime_post_snapshots_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "realtime_board_urls" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "realtime_board_urls_url_key" ON "realtime_board_urls"("url");

-- CreateIndex
CREATE UNIQUE INDEX "realtime_board_selectors_url_key" ON "realtime_board_selectors"("url");

-- CreateIndex
CREATE INDEX "realtime_post_snapshots_boardId_idx" ON "realtime_post_snapshots"("boardId");

-- CreateIndex
CREATE INDEX "realtime_post_snapshots_boardId_title_idx" ON "realtime_post_snapshots"("boardId", "title");
