-- CreateTable
CREATE TABLE "board_urls" (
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
CREATE TABLE "board_selectors" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "url" TEXT NOT NULL,
    "postContainer" TEXT NOT NULL,
    "titleSelector" TEXT NOT NULL,
    "dateSelector" TEXT,
    "linkSelector" TEXT,
    "description" TEXT,
    "analyzedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "board_selectors_url_fkey" FOREIGN KEY ("url") REFERENCES "board_urls" ("url") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "board_urls_url_key" ON "board_urls"("url");

-- CreateIndex
CREATE UNIQUE INDEX "board_selectors_url_key" ON "board_selectors"("url");
