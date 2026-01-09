"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import BottomNavigation from '@/components/BottomNavigation';

interface NoticeUrl {
  id: number;
  name: string;
  url: string;
  department: string;
  isActive: boolean;
  lastChecked?: string;
  newPostsCount?: number;
  selectors?: {
    postContainer: string;
    titleSelector: string;
    dateSelector?: string;
    linkSelector?: string;
  };
}

interface LatestPost {
  title: string;
  date?: string;
  url?: string;
}

interface CheckResult {
  id: number;
  name: string;
  success: boolean;
  newPostsCount: number;
  newPosts?: LatestPost[];
  error?: string;
  debugInfo?: string;
}

interface PostSnapshot {
  id: number;
  title: string;
  url?: string;
  date?: string;
  createdAt: string;
}

export default function GovernmentNotice() {
  const router = useRouter();
  const [urls, setUrls] = useState<NoticeUrl[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [checkResults, setCheckResults] = useState<CheckResult[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [selectedBoardId, setSelectedBoardId] = useState<number | null>(null);
  const [boardSnapshots, setBoardSnapshots] = useState<PostSnapshot[]>([]);
  const [isLoadingSnapshots, setIsLoadingSnapshots] = useState(false);
  const [snapshotSearchQuery, setSnapshotSearchQuery] = useState('');

  // 폼 입력 상태
  const [formData, setFormData] = useState({
    name: '',
    url: '',
    department: '',
  });

  // 페이지 로드 시 DB에서 게시판 목록 가져오기
  useEffect(() => {
    loadBoards();
  }, []);

  const loadBoards = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/boards');
      const data = await response.json();

      if (response.ok) {
        // DB 데이터를 프론트엔드 형식으로 변환
        const boards: NoticeUrl[] = data.boards.map((board: any) => ({
          id: board.id,
          name: board.name,
          url: board.url,
          department: board.department,
          isActive: board.isActive,
          lastChecked: board.lastChecked ? new Date(board.lastChecked).toLocaleString('ko-KR') : undefined,
          newPostsCount: board.newPostsCount,
          selectors: board.selector ? {
            postContainer: board.selector.postContainer,
            titleSelector: board.selector.titleSelector,
            dateSelector: board.selector.dateSelector,
            linkSelector: board.selector.linkSelector,
          } : undefined,
        }));
        setUrls(boards);
      } else {
        console.error('게시판 목록 로드 실패:', data.error);
      }
    } catch (error) {
      console.error('게시판 목록 로드 오류:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddUrl = async () => {
    if (!formData.name || !formData.url || !formData.department) {
      alert('모든 필드를 입력해주세요.');
      return;
    }

    // URL 유효성 검사
    try {
      new URL(formData.url);
    } catch {
      alert('올바른 URL을 입력해주세요.');
      return;
    }

    setIsAnalyzing(true);

    try {
      // 1. 먼저 DB에 게시판 저장 (선택자 없이)
      const boardResponse = await fetch('/api/boards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          url: formData.url,
          department: formData.department,
        }),
      });

      const boardData = await boardResponse.json();

      if (!boardResponse.ok) {
        throw new Error(boardData.error || '게시판 저장에 실패했습니다.');
      }

      // 2. LLM으로 게시판 분석 (이제 BoardUrl이 존재하므로 선택자도 DB에 저장됨)
      const analyzeResponse = await fetch('/api/analyze-board', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: formData.url,
          name: formData.name,
        }),
      });

      const analyzeData = await analyzeResponse.json();

      if (!analyzeResponse.ok) {
        console.error('Analyze board error:', analyzeData);
        const errorMsg = analyzeData.error || '게시판 분석에 실패했습니다.';
        const detailMsg = analyzeData.details ? `\n\n상세: ${analyzeData.details}` : '';
        throw new Error(errorMsg + detailMsg);
      }

      // 분석 결과 표시
      if (analyzeData.testResults && analyzeData.testResults.sampleTitles.length > 0) {
        const sampleTitles = analyzeData.testResults.sampleTitles.slice(0, 3).join('\n');
        const warningMsg = analyzeData.testResults.warning ? `\n\n${analyzeData.testResults.warning}` : '';
        const message = analyzeData.isDynamic
          ? `${analyzeData.dynamicMessage}\n\n샘플 게시글:\n${sampleTitles}${warningMsg}`
          : `${analyzeData.dynamicMessage}\n\n샘플 게시글:\n${sampleTitles}${warningMsg}`;
        alert(message);
      } else if (analyzeData.fromCache) {
        console.log('DB에 저장된 선택자 사용:', analyzeData.selectors);
      } else if (analyzeData.isDynamic) {
        alert(analyzeData.dynamicMessage);
      }

      // 3. 목록 새로고침
      await loadBoards();
      setFormData({ name: '', url: '', department: '' });
      setShowAddForm(false);
      alert('✅ 게시판이 성공적으로 추가되었습니다!');
    } catch (error) {
      console.error('게시판 추가 오류:', error);
      alert(error instanceof Error ? error.message : '게시판 추가 중 오류가 발생했습니다.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDeleteUrl = async (id: number) => {
    if (!confirm('이 URL을 삭제하시겠습니까?')) {
      return;
    }

    try {
      const response = await fetch(`/api/boards?id=${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        await loadBoards();
        alert('게시판이 삭제되었습니다.');
      } else {
        const data = await response.json();
        throw new Error(data.error || '삭제에 실패했습니다.');
      }
    } catch (error) {
      console.error('게시판 삭제 오류:', error);
      alert(error instanceof Error ? error.message : '게시판 삭제 중 오류가 발생했습니다.');
    }
  };

  const toggleUrlActive = async (id: number) => {
    const url = urls.find(u => u.id === id);
    if (!url) return;

    try {
      const response = await fetch('/api/boards', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id,
          isActive: !url.isActive,
        }),
      });

      if (response.ok) {
        await loadBoards();
      } else {
        const data = await response.json();
        throw new Error(data.error || '업데이트에 실패했습니다.');
      }
    } catch (error) {
      console.error('게시판 활성화 토글 오류:', error);
      alert(error instanceof Error ? error.message : '업데이트 중 오류가 발생했습니다.');
    }
  };

  const handleCheckNotices = async () => {
    const activeUrls = urls.filter(url => url.isActive);
    if (activeUrls.length === 0) {
      alert('활성화된 게시판이 없습니다.');
      return;
    }

    // 선택자가 없는 게시판 확인
    const urlsWithoutSelectors = activeUrls.filter(url => !url.selectors);
    if (urlsWithoutSelectors.length > 0) {
      alert(`다음 게시판은 분석이 필요합니다:\n${urlsWithoutSelectors.map(u => u.name).join('\n')}\n\n게시판을 삭제하고 다시 추가해주세요.`);
      return;
    }

    setIsChecking(true);
    setShowResults(false);

    try {
      console.log('Checking notices with URLs:', activeUrls);

      const response = await fetch('/api/check-notices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ urls: activeUrls }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '공고 확인에 실패했습니다.');
      }

      // 신규 공고가 있는지 확인
      const totalNewPosts = data.results.reduce((sum: number, result: any) => sum + (result.newPostsCount || 0), 0);

      if (totalNewPosts === 0) {
        alert('📢 신규 작성된 공고가 없습니다.');
      } else {
        setCheckResults(data.results);
        setShowResults(true);
      }

      // DB에서 최신 게시판 목록 가져오기 (lastChecked, newPostsCount 업데이트 반영)
      await loadBoards();
    } catch (error) {
      console.error('공고 확인 오류:', error);
      alert(error instanceof Error ? error.message : '공고 확인 중 오류가 발생했습니다.');
    } finally {
      setIsChecking(false);
    }
  };

  const handleViewSnapshots = async (boardId: number) => {
    setSelectedBoardId(boardId);
    setIsLoadingSnapshots(true);
    setSnapshotSearchQuery('');

    try {
      const response = await fetch(`/api/boards/${boardId}/snapshots`);
      const data = await response.json();

      if (response.ok) {
        setBoardSnapshots(data.snapshots);
      } else {
        alert('스냅샷을 불러오는데 실패했습니다.');
      }
    } catch (error) {
      console.error('스냅샷 로드 오류:', error);
      alert('스냅샷을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setIsLoadingSnapshots(false);
    }
  };

  const closeSnapshotModal = () => {
    setSelectedBoardId(null);
    setBoardSnapshots([]);
    setSnapshotSearchQuery('');
  };

  const filteredSnapshots = boardSnapshots.filter(snapshot =>
    snapshot.title.toLowerCase().includes(snapshotSearchQuery.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-screen bg-gray-50 pb-20"
    >
      <div className="max-w-md mx-auto px-4 py-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          className="mb-6"
        >
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => router.push('/hr')}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span className="text-sm font-medium">뒤로</span>
          </motion.button>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            정부 공고 알리미
          </h1>
          <p className="text-sm text-gray-600">
            관심있는 정부 부처 공고 게시판을 등록하고 관리하세요
          </p>
        </motion.div>

        <div className="space-y-6">
          {/* Add URL Button */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.4 }}
          >
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="w-full px-6 py-4 rounded-xl font-semibold text-base text-white bg-primary hover:opacity-90 active:scale-[0.98] shadow-lg transition-all duration-200"
              style={{ backgroundColor: '#3B82F6' }}
            >
              {showAddForm ? '취소' : '+ 새 게시판 추가'}
            </button>
          </motion.div>

          {/* Add URL Form */}
          {showAddForm && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm"
            >
              <h3 className="text-lg font-bold text-gray-900 mb-4">게시판 정보 입력</h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">
                    게시판 이름
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="예: 중소벤처기업부 공고"
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-primary focus:ring-2 focus:ring-blue-50 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">
                    부처명
                  </label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="예: 중소벤처기업부"
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-primary focus:ring-2 focus:ring-blue-50 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">
                    게시판 URL
                  </label>
                  <input
                    type="url"
                    value={formData.url}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                    placeholder="https://example.gov.kr/board"
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-primary focus:ring-2 focus:ring-blue-50 outline-none transition-all"
                  />
                </div>

                <button
                  onClick={handleAddUrl}
                  disabled={isAnalyzing}
                  className="w-full px-6 py-3 rounded-lg font-semibold text-base text-white bg-primary hover:opacity-90 active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ backgroundColor: '#3B82F6' }}
                >
                  {isAnalyzing ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      분석 중...
                    </span>
                  ) : (
                    '추가하기'
                  )}
                </button>
              </div>
            </motion.div>
          )}

          {/* Loading State */}
          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <svg className="animate-spin h-8 w-8 text-primary" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
          ) : urls.length > 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-900">등록된 게시판</h2>
                <span className="text-sm text-gray-600">
                  총 <span className="font-semibold text-primary">{urls.length}개</span>
                </span>
              </div>

              <div className="space-y-3">
                {urls.map((urlItem, index) => (
                  <motion.div
                    key={urlItem.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05, duration: 0.3 }}
                    className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm relative"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 pr-16">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-base font-bold text-gray-900">
                            {urlItem.name}
                          </h3>
                          {urlItem.newPostsCount > 0 && (
                            <span className="px-2 py-0.5 text-xs font-semibold text-white bg-red-500 rounded-full">
                              NEW {urlItem.newPostsCount}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mb-2">
                          {urlItem.department}
                        </p>
                        <a
                          href={urlItem.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium underline"
                          style={{ color: '#3B82F6' }}
                        >
                          게시판 링크
                        </a>
                      </div>

                      <button
                        onClick={() => toggleUrlActive(urlItem.id)}
                        className={`flex-shrink-0 ml-3 w-12 h-6 rounded-full transition-colors duration-200 ${
                          urlItem.isActive ? 'bg-primary' : 'bg-gray-300'
                        }`}
                        style={{ backgroundColor: urlItem.isActive ? '#3B82F6' : undefined }}
                      >
                        <div
                          className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform duration-200 ${
                            urlItem.isActive ? 'translate-x-6' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>

                    {urlItem.lastChecked && (
                      <p className="text-xs text-gray-500 mb-3">
                        마지막 확인: {urlItem.lastChecked}
                      </p>
                    )}

                    <div className="flex gap-2 absolute bottom-4 right-4">
                      <button
                        onClick={() => handleViewSnapshots(urlItem.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 active:scale-[0.98] transition-all duration-200"
                      >
                        공고 보기
                      </button>
                      <button
                        onClick={() => handleDeleteUrl(urlItem.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 active:scale-[0.98] transition-all duration-200"
                      >
                        삭제
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* 공고 확인 버튼 */}
              <button
                onClick={handleCheckNotices}
                disabled={urls.filter(url => url.isActive).length === 0 || isChecking}
                className="w-full px-6 py-4 rounded-xl font-semibold text-base text-white bg-primary hover:opacity-90 active:scale-[0.98] shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: '#3B82F6' }}
              >
                {isChecking ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    확인 중...
                  </span>
                ) : (
                  '공고 확인'
                )}
              </button>
            </motion.div>
          ) : (
            !showAddForm && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="bg-white rounded-xl border border-gray-200 p-8 text-center"
              >
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                </div>
                <h3 className="text-base font-bold text-gray-900 mb-1">
                  등록된 게시판이 없습니다
                </h3>
                <p className="text-sm text-gray-600">
                  관심있는 정부 부처 게시판을 추가해보세요
                </p>
              </motion.div>
            )
          )}

          {/* 확인 결과 표시 */}
          {showResults && checkResults.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-900">확인 결과</h2>
                <button
                  onClick={() => setShowResults(false)}
                  className="text-sm text-gray-600 hover:text-gray-900"
                >
                  닫기
                </button>
              </div>

              {checkResults.map((result, index) => (
                <motion.div
                  key={result.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05, duration: 0.3 }}
                  className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-bold text-gray-900">{result.name}</h3>
                    {result.success ? (
                      <span className="px-2 py-1 text-xs font-semibold text-green-600 bg-green-50 rounded-lg">
                        성공
                      </span>
                    ) : (
                      <span className="px-2 py-1 text-xs font-semibold text-red-600 bg-red-50 rounded-lg">
                        실패
                      </span>
                    )}
                  </div>

                  {result.success && result.newPosts && result.newPosts.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-gray-700 mb-2">
                        신규 게시글 ({result.newPostsCount}개 발견)
                      </p>
                      {result.newPosts.map((post: LatestPost, postIndex: number) => (
                        <div key={postIndex} className="p-2 bg-gray-50 rounded-lg">
                          {post.url ? (
                            <a
                              href={post.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-medium underline hover:opacity-80"
                              style={{ color: '#3B82F6' }}
                            >
                              {post.title}
                            </a>
                          ) : (
                            <p className="text-sm text-gray-900">{post.title}</p>
                          )}
                          {post.date && (
                            <p className="text-xs text-gray-500 mt-1">{post.date}</p>
                          )}
                        </div>
                      ))}
                      {result.debugInfo && (
                        <details className="mt-3">
                          <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-700">
                            디버그 정보 보기
                          </summary>
                          <pre className="mt-2 p-2 bg-gray-100 rounded text-xs text-gray-700 whitespace-pre-wrap">
                            {result.debugInfo}
                          </pre>
                        </details>
                      )}
                    </div>
                  ) : result.success ? (
                    <div>
                      <p className="text-sm text-gray-600 mb-2">게시글을 찾을 수 없습니다.</p>
                      {result.debugInfo && (
                        <details>
                          <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-700">
                            디버그 정보 보기
                          </summary>
                          <pre className="mt-2 p-2 bg-gray-100 rounded text-xs text-gray-700 whitespace-pre-wrap">
                            {result.debugInfo}
                          </pre>
                        </details>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-red-600">
                      오류: {result.error || '알 수 없는 오류'}
                    </p>
                  )}
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
      </div>

      <BottomNavigation />

      {/* 공고 목록 모달 */}
      {selectedBoardId !== null && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4"
          onClick={closeSnapshotModal}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 모달 헤더 */}
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  {urls.find(u => u.id === selectedBoardId)?.name} 공고 목록
                </h2>
                <button
                  onClick={closeSnapshotModal}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* 검색 바 */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="공고 제목으로 검색..."
                  value={snapshotSearchQuery}
                  onChange={(e) => setSnapshotSearchQuery(e.target.value)}
                  className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <svg
                  className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>

              <p className="text-sm text-gray-500 mt-2">
                총 {filteredSnapshots.length}개의 공고
              </p>
            </div>

            {/* 모달 컨텐츠 (스크롤 가능) */}
            <div className="flex-1 overflow-y-auto p-6">
              {isLoadingSnapshots ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
              ) : filteredSnapshots.length === 0 ? (
                <div className="text-center text-gray-500 py-8">
                  {snapshotSearchQuery ? '검색 결과가 없습니다.' : '저장된 공고가 없습니다.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSnapshots.map((snapshot, index) => (
                    <div
                      key={snapshot.id}
                      className="p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-semibold text-gray-500">#{index + 1}</span>
                            {snapshot.date && (
                              <span className="text-xs text-gray-500">{snapshot.date}</span>
                            )}
                          </div>
                          {snapshot.url ? (
                            <a
                              href={snapshot.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline break-words"
                            >
                              {snapshot.title}
                            </a>
                          ) : (
                            <p className="text-sm text-gray-900 break-words">{snapshot.title}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 모달 푸터 */}
            <div className="p-4 border-t border-gray-200">
              <button
                onClick={closeSnapshotModal}
                className="w-full px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-lg transition-colors"
              >
                닫기
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
