import cron from 'node-cron';
import { prisma } from './prisma';
import * as cheerio from 'cheerio';

interface NewNotice {
  id: number;
  boardName: string;
  boardUrl: string;
  title: string;
  url?: string;
  date?: string;
  discoveredAt: string;
}

// 전역 상태
let isRunning = false;
let isStarting = false; // 중복 시작 방지 플래그
let cronJob: cron.ScheduledTask | null = null;
let newNotices: NewNotice[] = [];
let lastChecked: string = '';

// 단일 게시판 크롤링 함수
async function crawlBoard(urlItem: any, now: Date) {
  if (!urlItem.selector) {
    console.log(`⚠️ ${urlItem.name}: 선택자 정보 없음`);
    return { success: false, newCount: 0, totalCount: 0 };
  }

  const response = await fetch(urlItem.url);
  const html = await response.text();
  const $ = cheerio.load(html);

  const posts: Array<{ title: string; url?: string; date?: string }> = [];
  $(urlItem.selector.postContainer).each((_, element) => {
    const $el = $(element);
    const titleEl = urlItem.selector!.titleSelector
      ? $el.find(urlItem.selector!.titleSelector)
      : $el;
    const title = titleEl.text().trim();

    if (!title) return;

    let url = urlItem.selector!.linkSelector
      ? $el.find(urlItem.selector!.linkSelector).attr('href')
      : titleEl.attr('href');

    // href가 없거나 빈 문자열이면 게시판 URL 사용
    if (!url || url.trim() === '') {
      url = urlItem.url;
    }

    const date = urlItem.selector!.dateSelector
      ? $el.find(urlItem.selector!.dateSelector).text().trim()
      : undefined;

    posts.push({ title, url, date });
  });

  // N+1 쿼리 해결: 배치로 기존 스냅샷 조회
  const postTitles = posts.map(p => p.title);
  const existingSnapshots = await prisma.realtimePostSnapshot.findMany({
    where: {
      boardId: urlItem.id,
      title: {
        in: postTitles,
      },
    },
  });

  // 기존 스냅샷을 Map으로 변환 (O(1) 조회)
  const existingMap = new Map(
    existingSnapshots.map(snapshot => [snapshot.title, snapshot])
  );

  // 새 공고와 기존 공고 분리
  const postsToCreate: Array<{ title: string; url?: string; date?: string }> = [];
  const postsToUpdate: Array<{ id: number; url?: string; date?: string }> = [];

  for (const post of posts) {
    const existing = existingMap.get(post.title);
    if (existing) {
      postsToUpdate.push({
        id: existing.id,
        url: post.url,
        date: post.date,
      });
    } else {
      postsToCreate.push(post);
    }
  }

  // 배치 생성 및 업데이트를 트랜잭션으로 처리
  const createdSnapshots = await prisma.$transaction(async (tx) => {
    // 새 공고 배치 생성
    const created = [];
    if (postsToCreate.length > 0) {
      for (const post of postsToCreate) {
        const newSnapshot = await tx.realtimePostSnapshot.create({
          data: {
            boardId: urlItem.id,
            title: post.title,
            url: post.url,
            date: post.date,
            createdAt: now,
            lastSeenAt: now,
            isNew: true,
          },
        });
        created.push(newSnapshot);
      }
    }

    // 기존 공고 배치 업데이트
    if (postsToUpdate.length > 0) {
      await Promise.all(
        postsToUpdate.map(post =>
          tx.realtimePostSnapshot.update({
            where: { id: post.id },
            data: {
              lastSeenAt: now,
              isNew: false,
              url: post.url,
              date: post.date,
            },
          })
        )
      );
    }

    return created;
  });

  // 새 공고를 실시간 목록에 추가
  for (const snapshot of createdSnapshots) {
    const originalPost = postsToCreate.find(p => p.title === snapshot.title);
    newNotices.unshift({
      id: snapshot.id,
      boardName: urlItem.name,
      boardUrl: urlItem.url,
      title: snapshot.title,
      url: originalPost?.url,
      date: originalPost?.date,
      discoveredAt: now.toISOString(),
    });
  }

  const newCount = createdSnapshots.length;

  // 게시판 정보 업데이트
  await prisma.realtimeBoardUrl.update({
    where: { id: urlItem.id },
    data: {
      lastChecked: now,
      newPostsCount: newCount,
    },
  });

  console.log(`✅ ${urlItem.name}: ${posts.length}개 확인, ${newCount}개 신규`);
  return { success: true, newCount, totalCount: posts.length };
}

// 크롤링 로직 (실시간 알리미 전용 DB 사용)
async function crawlAllBoards() {
  try {
    console.log('🔄 실시간 크롤링 시작:', new Date().toISOString());
    lastChecked = new Date().toISOString();

    const activeUrls = await prisma.realtimeBoardUrl.findMany({
      where: { isActive: true },
      include: { selector: true },
    });

    const now = new Date();

    for (const urlItem of activeUrls) {
      try {
        await crawlBoard(urlItem, now);
      } catch (error) {
        console.error(`❌ ${urlItem.name} 크롤링 실패:`, error);
      }
    }

    // 30일 이상 안 본 공고 자동 삭제
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const cleanupResult = await prisma.realtimePostSnapshot.deleteMany({
      where: {
        lastSeenAt: {
          lt: thirtyDaysAgo,
        },
      },
    });

    if (cleanupResult.count > 0) {
      console.log(`🧹 ${cleanupResult.count}개의 오래된 공고 삭제`);
    }

    console.log('✅ 실시간 크롤링 완료:', new Date().toISOString());
  } catch (error) {
    console.error('❌ 실시간 크롤링 오류:', error);
  }
}

// 모니터링 시작
export async function startMonitoring() {
  if (isRunning) {
    console.log('⚠️ 이미 모니터링이 실행 중입니다.');
    return false;
  }

  // 중복 시작 방지
  if (isStarting) {
    console.log('⚠️ 모니터링 시작 중입니다. 잠시만 기다려주세요.');
    return false;
  }

  isStarting = true;

  try {
    // DB에서 isNew=true인 스냅샷 불러와서 메모리에 복원
    try {
      const newSnapshots = await prisma.realtimePostSnapshot.findMany({
        where: { isNew: true },
        include: { board: true },
        orderBy: { createdAt: 'desc' },
      });

      newNotices = newSnapshots.map(snapshot => ({
        id: snapshot.id,
        boardName: snapshot.board.name,
        boardUrl: snapshot.board.url,
        title: snapshot.title,
        url: snapshot.url || undefined,
        date: snapshot.date || undefined,
        discoveredAt: snapshot.createdAt.toISOString(),
      }));

      console.log(`📋 DB에서 ${newNotices.length}개의 신규 공고 복원`);
    } catch (error) {
      console.error('❌ 신규 공고 복원 실패:', error);
    }

    // 10분마다 실행 (cron 표현식: */10 * * * *)
    cronJob = cron.schedule('*/10 * * * *', () => {
      crawlAllBoards();
    });

    // 즉시 한 번 실행
    crawlAllBoards();

    isRunning = true;

    // DB에 모니터링 상태 저장 (나중에 저장, 실패해도 진행)
    try {
      await prisma.realtimeMonitoringConfig.upsert({
        where: { id: 1 },
        update: { isEnabled: true },
        create: { id: 1, isEnabled: true },
      });
      console.log('💾 모니터링 상태를 DB에 저장 (enabled=true)');
    } catch (error) {
      console.error('❌ 모니터링 상태 저장 실패:', error);
      // 에러를 throw하지 않고 로그만 남김 (모니터링 자체는 작동)
    }

    console.log('✅ 실시간 모니터링 시작 (10분 간격)');
    return true;
  } finally {
    isStarting = false;
  }
}

// 모니터링 중지
export async function stopMonitoring() {
  if (!isRunning || !cronJob) {
    console.log('⚠️ 실행 중인 모니터링이 없습니다.');
    return false;
  }

  cronJob.stop();
  cronJob = null;
  isRunning = false;

  // DB에 모니터링 상태 저장 (나중에 저장, 실패해도 진행)
  try {
    await prisma.realtimeMonitoringConfig.upsert({
      where: { id: 1 },
      update: { isEnabled: false },
      create: { id: 1, isEnabled: false },
    });
    console.log('💾 모니터링 상태를 DB에 저장 (enabled=false)');
  } catch (error) {
    console.error('❌ 모니터링 상태 저장 실패:', error);
    // 에러를 throw하지 않고 로그만 남김 (모니터링 자체는 작동)
  }

  console.log('🛑 실시간 모니터링 중지');
  return true;
}

// 상태 조회 (DB와 동기화)
export async function getMonitoringStatus() {
  console.log('[getMonitoringStatus] 호출됨 - 현재 메모리 상태:', { isRunning, lastChecked, newNoticesCount: newNotices.length });

  // DB에서 실제 상태 확인
  try {
    const config = await prisma.realtimeMonitoringConfig.findUnique({
      where: { id: 1 },
    });

    const dbEnabled = config?.isEnabled ?? false;
    console.log('[getMonitoringStatus] DB 상태:', { dbEnabled, configExists: !!config });

    // DB와 메모리 상태가 불일치하면 메모리를 DB에 맞춤
    if (dbEnabled && !isRunning) {
      console.log('⚠️ DB는 enabled인데 메모리는 disabled. 모니터링을 자동 시작합니다.');
      await startMonitoring();
    } else if (!dbEnabled && isRunning) {
      console.log('⚠️ DB는 disabled인데 메모리는 enabled. 모니터링을 중지합니다.');
      await stopMonitoring();
    } else {
      console.log('[getMonitoringStatus] DB와 메모리 상태가 일치합니다.');
    }

    const result = {
      isRunning,
      lastChecked,
      newNoticesCount: newNotices.length,
    };
    console.log('[getMonitoringStatus] 반환 값:', result);
    return result;
  } catch (error) {
    console.error('❌ 모니터링 상태 조회 실패:', error);
    return {
      isRunning,
      lastChecked,
      newNoticesCount: newNotices.length,
    };
  }
}

// 새 공고 목록 조회 (DB와 동기화)
export async function getNewNotices() {
  try {
    // DB에서 isNew=true인 스냅샷 조회
    const newSnapshots = await prisma.realtimePostSnapshot.findMany({
      where: { isNew: true },
      include: { board: true },
      orderBy: { createdAt: 'desc' },
    });

    // DB와 메모리 동기화
    newNotices = newSnapshots.map(snapshot => ({
      id: snapshot.id,
      boardName: snapshot.board.name,
      boardUrl: snapshot.board.url,
      title: snapshot.title,
      url: snapshot.url || undefined,
      date: snapshot.date || undefined,
      discoveredAt: snapshot.createdAt.toISOString(),
    }));

    return {
      newNotices,
      lastChecked,
    };
  } catch (error) {
    console.error('❌ 신규 공고 조회 실패:', error);
    return {
      newNotices: [],
      lastChecked: '',
    };
  }
}

// 새 공고 목록 초기화
export function clearNewNotices() {
  newNotices = [];
}

// 특정 공고 확인 (목록에서 제거 + DB에 isNew=false 저장)
export async function markNoticeAsRead(noticeId: number) {
  // DB에서 isNew를 false로 업데이트
  try {
    await prisma.realtimePostSnapshot.update({
      where: { id: noticeId },
      data: { isNew: false },
    });
    console.log(`✅ 공고 ${noticeId} 확인 처리 완료 (isNew=false)`);
  } catch (error) {
    console.error(`❌ 공고 ${noticeId} DB 업데이트 실패:`, error);
    throw error;
  }

  // 메모리에서도 제거
  newNotices = newNotices.filter(notice => notice.id !== noticeId);

  return {
    success: true,
    remainingCount: newNotices.length,
  };
}

// 특정 공고 상세 정보 조회
export function getNoticeDetail(noticeId: number) {
  const notice = newNotices.find(n => n.id === noticeId);
  return notice || null;
}

// 단일 게시판 크롤링 (게시판 등록 시 즉시 실행용)
export async function crawlSingleBoard(boardId: number) {
  try {
    const board = await prisma.realtimeBoardUrl.findUnique({
      where: { id: boardId },
      include: { selector: true },
    });

    if (!board) {
      throw new Error('게시판을 찾을 수 없습니다.');
    }

    const now = new Date();
    const result = await crawlBoard(board, now);

    return result;
  } catch (error) {
    console.error('단일 게시판 크롤링 실패:', error);
    throw error;
  }
}

// 특정 게시판의 신규 공고 제거 (게시판 삭제 시)
export async function removeBoardNotices(boardId: number) {
  try {
    // DB에서 해당 게시판의 스냅샷 ID 조회
    const snapshots = await prisma.realtimePostSnapshot.findMany({
      where: { boardId },
      select: { id: true },
    });

    const snapshotIds = snapshots.map(s => s.id);

    // 메모리에서 해당 게시판의 신규 공고 제거
    const beforeCount = newNotices.length;
    newNotices = newNotices.filter(notice => !snapshotIds.includes(notice.id));
    const afterCount = newNotices.length;

    console.log(`🗑️ 게시판 삭제: ${beforeCount - afterCount}개의 신규 공고 제거`);

    return {
      success: true,
      removedCount: beforeCount - afterCount,
      remainingCount: afterCount,
    };
  } catch (error) {
    console.error('게시판 공고 제거 실패:', error);
    throw error;
  }
}

// 서버 시작 시 자동으로 모니터링 상태 복원
async function initializeMonitoring() {
  try {
    const config = await prisma.realtimeMonitoringConfig.findUnique({
      where: { id: 1 },
    });

    if (config?.isEnabled) {
      console.log('🔄 이전 세션에서 모니터링이 활성화되어 있었습니다. 자동으로 재시작합니다...');
      await startMonitoring();
    } else {
      console.log('💤 모니터링이 비활성화 상태입니다.');
    }
  } catch (error) {
    console.error('❌ 모니터링 상태 복원 실패:', error);
  }
}

// 서버 시작 시 자동 실행
initializeMonitoring();
