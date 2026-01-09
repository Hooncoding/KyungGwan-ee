'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import BottomNavigation from '@/components/BottomNavigation';

interface BoardUrl {
  id: number;
  name: string;
  url: string;
  department: string;
  isActive: boolean;
  createdAt: string;
  lastChecked: string | null;
  newPostsCount: number;
  selector: {
    postContainer: string;
    titleSelector: string;
    dateSelector?: string;
    linkSelector?: string;
  } | null;
}

interface NewNotice {
  id: number;
  boardName: string;
  boardUrl: string;
  title: string;
  url?: string;
  date?: string;
  discoveredAt: string;
}

interface Snapshot {
  id: number;
  title: string;
  url?: string;
  date?: string;
  createdAt: string;
  lastSeenAt: string;
  isNew: boolean;
}

export default function RealtimeNoticePage() {
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [newNotices, setNewNotices] = useState<NewNotice[]>([]);
  const [lastChecked, setLastChecked] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'running' | 'error'>('idle');

  // 게시판 관리 상태
  const [boards, setBoards] = useState<BoardUrl[]>([]);
  const [showBoardManagement, setShowBoardManagement] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', url: '', department: '' });
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<number | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [selectedNotice, setSelectedNotice] = useState<NewNotice | null>(null);

  // URL을 절대 URL로 변환하는 함수
  const getAbsoluteUrl = (boardUrl: string, relativeUrl?: string): string | null => {
    if (!relativeUrl) return null;

    // 이미 절대 URL인 경우
    if (relativeUrl.startsWith('http://') || relativeUrl.startsWith('https://')) {
      return relativeUrl;
    }

    try {
      const base = new URL(boardUrl);

      // 상대 URL인 경우
      if (relativeUrl.startsWith('/')) {
        return `${base.origin}${relativeUrl}`;
      } else if (relativeUrl.startsWith('#')) {
        // 해시 URL인 경우 게시판 URL에 추가
        return `${boardUrl}${relativeUrl}`;
      } else {
        // 그 외의 경우 (예: "./file.html")
        const basePath = base.pathname.substring(0, base.pathname.lastIndexOf('/') + 1);
        return `${base.origin}${basePath}${relativeUrl}`;
      }
    } catch (e) {
      console.error('URL 변환 실패:', e);
      return null;
    }
  };

  // 게시판 목록 불러오기
  const loadBoards = async () => {
    try {
      const response = await fetch('/api/realtime-boards');
      const data = await response.json();
      if (response.ok) {
        setBoards(data.boards);
      }
    } catch (error) {
      console.error('Error loading boards:', error);
    }
  };

  // 게시판 추가
  const handleAddBoard = async () => {
    if (!formData.name || !formData.url || !formData.department) {
      alert('모든 필드를 입력해주세요.');
      return;
    }

    setAnalyzing(true);

    try {
      // 1. 게시판 생성
      const createResponse = await fetch('/api/realtime-boards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const createData = await createResponse.json();

      if (!createResponse.ok) {
        throw new Error(createData.error || '게시판 등록 실패');
      }

      // 2. 선택자 분석
      const analyzeResponse = await fetch('/api/realtime-boards/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: formData.url, name: formData.name }),
      });

      const analyzeData = await analyzeResponse.json();

      if (!analyzeResponse.ok) {
        await fetch(`/api/realtime-boards?id=${createData.board.id}`, {
          method: 'DELETE',
        });
        throw new Error(analyzeData.error || '게시판 분석 실패');
      }

      alert('게시판이 성공적으로 등록되었습니다!');
      setFormData({ name: '', url: '', department: '' });
      setShowAddForm(false);
      loadBoards();
    } catch (error) {
      alert(error instanceof Error ? error.message : '오류가 발생했습니다.');
    } finally {
      setAnalyzing(false);
    }
  };

  // 게시판 삭제
  const handleDeleteBoard = async (id: number) => {
    if (!confirm('정말 삭제하시겠습니까?')) return;

    try {
      const response = await fetch(`/api/realtime-boards?id=${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        alert('게시판이 삭제되었습니다.');
        loadBoards();
      }
    } catch (error) {
      alert('삭제 중 오류가 발생했습니다.');
    }
  };

  // 스냅샷 조회
  const loadSnapshots = async (boardId: number) => {
    try {
      const response = await fetch(`/api/realtime-boards/${boardId}/snapshots`);
      const data = await response.json();
      if (response.ok) {
        setSnapshots(data.snapshots);
        setSelectedBoard(boardId);
      }
    } catch (error) {
      console.error('Error loading snapshots:', error);
    }
  };

  // 실시간 모니터링 시작/중지
  const toggleMonitoring = async () => {
    try {
      const response = await fetch('/api/realtime-monitor/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enable: !isMonitoring }),
      });

      const data = await response.json();

      if (response.ok) {
        setIsMonitoring(data.isRunning);
        setStatus(data.isRunning ? 'running' : 'idle');
      } else {
        setStatus('error');
        alert(data.error || '모니터링 토글 실패');
      }
    } catch (error) {
      console.error('Error toggling monitoring:', error);
      setStatus('error');
      alert('모니터링 토글 중 오류가 발생했습니다.');
    }
  };

  // 공고 확인하기
  const handleMarkAsRead = async (noticeId: number) => {
    try {
      const response = await fetch('/api/realtime-monitor/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ noticeId }),
      });

      const data = await response.json();

      if (response.ok) {
        // 로컬 상태 업데이트
        setNewNotices(prev => prev.filter(n => n.id !== noticeId));
        setSelectedNotice(null);
      } else {
        alert(data.error || '공고 확인 처리 실패');
      }
    } catch (error) {
      console.error('Error marking notice as read:', error);
      alert('공고 확인 처리 중 오류가 발생했습니다.');
    }
  };

  // 새 공고 폴링
  useEffect(() => {
    if (!isMonitoring) return;

    const interval = setInterval(async () => {
      try {
        const response = await fetch('/api/realtime-monitor/new-notices');
        const data = await response.json();

        if (response.ok) {
          setNewNotices(data.newNotices);
          setLastChecked(data.lastChecked);
        }
      } catch (error) {
        console.error('Error fetching new notices:', error);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [isMonitoring]);

  // 모니터링 상태 확인 및 게시판 목록 로드
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const response = await fetch('/api/realtime-monitor/status');
        const data = await response.json();

        if (response.ok) {
          setIsMonitoring(data.isRunning);
          setStatus(data.isRunning ? 'running' : 'idle');
          setLastChecked(data.lastChecked || '');
        }
      } catch (error) {
        console.error('Error checking status:', error);
      }
    };

    const loadNewNotices = async () => {
      try {
        const response = await fetch('/api/realtime-monitor/new-notices');
        const data = await response.json();

        if (response.ok) {
          setNewNotices(data.newNotices);
          setLastChecked(data.lastChecked);
        }
      } catch (error) {
        console.error('Error loading new notices:', error);
      }
    };

    checkStatus();
    loadBoards();
    loadNewNotices();

    // 페이지가 다시 보일 때마다 상태 확인
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        checkStatus();
        loadNewNotices();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="max-w-4xl mx-auto p-6">
        {/* 헤더 */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-lg shadow-md p-6 mb-6"
        >
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            실시간 정부 공고 알리미
          </h1>
          <p className="text-gray-600 mb-6">
            등록된 게시판을 10분마다 자동으로 크롤링하여 새로운 공고를 실시간으로 알려드립니다.
          </p>

          {/* 상태 표시 */}
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center gap-2">
              <div
                className={`w-3 h-3 rounded-full ${
                  status === 'running'
                    ? 'bg-green-500 animate-pulse'
                    : status === 'error'
                    ? 'bg-red-500'
                    : 'bg-gray-400'
                }`}
              />
              <span className="text-sm font-medium text-gray-700">
                {status === 'running'
                  ? '실시간 모니터링 중...'
                  : status === 'error'
                  ? '오류 발생'
                  : '모니터링 대기 중'}
              </span>
            </div>

            {lastChecked && (
              <span className="text-sm text-gray-500">
                마지막 확인: {new Date(lastChecked).toLocaleString('ko-KR')}
              </span>
            )}
          </div>

          {/* 컨트롤 버튼 */}
          <div className="flex gap-3">
            <button
              onClick={toggleMonitoring}
              className={`px-6 py-3 rounded-lg font-semibold text-white transition-colors ${
                isMonitoring
                  ? 'bg-red-500 hover:bg-red-600'
                  : 'bg-blue-500 hover:bg-blue-600'
              }`}
            >
              {isMonitoring ? '모니터링 중지' : '모니터링 시작'}
            </button>

            <button
              onClick={() => setShowBoardManagement(true)}
              className="px-6 py-3 rounded-lg font-semibold bg-gray-600 hover:bg-gray-700 text-white transition-colors"
            >
              게시판 관리
            </button>
          </div>
        </motion.div>

        {/* 새로 발견된 공고 */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">
            새로 발견된 공고 ({newNotices.length})
          </h2>

          {newNotices.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              {isMonitoring
                ? '새로운 공고가 발견되면 여기에 표시됩니다.'
                : '모니터링을 시작하면 새 공고가 여기에 표시됩니다.'}
            </div>
          ) : (
            <div className="space-y-3">
              {newNotices.map((notice) => (
                <div
                  key={notice.id}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs font-semibold rounded">
                          {notice.boardName}
                        </span>
                        <span className="px-2 py-1 bg-red-100 text-red-800 text-xs font-semibold rounded">
                          NEW
                        </span>
                      </div>
                      <h3 className="font-semibold text-gray-800 mb-1">
                        {notice.url ? (
                          <a
                            href={notice.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline"
                          >
                            {notice.title}
                          </a>
                        ) : (
                          notice.title
                        )}
                      </h3>
                      {notice.date && (
                        <p className="text-sm text-gray-500">게시일: {notice.date}</p>
                      )}
                      <p className="text-xs text-gray-400 mt-2">
                        발견: {new Date(notice.discoveredAt).toLocaleString('ko-KR')}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => setSelectedNotice(notice)}
                        className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                      >
                        확인하기
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 게시판 관리 모달 */}
      <AnimatePresence>
        {showBoardManagement && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={() => {
              setShowBoardManagement(false);
              setShowAddForm(false);
            }}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[80vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 모달 헤더 */}
              <div className="bg-gray-50 p-6 border-b">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-2xl font-bold text-gray-800">게시판 관리</h2>
                  <button
                    onClick={() => {
                      setShowBoardManagement(false);
                      setShowAddForm(false);
                    }}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <p className="text-gray-600">
                  총 {boards.length}개 게시판을 모니터링 중이에요!
                </p>
              </div>

              {/* 모달 내용 */}
              <div className="p-6 overflow-y-auto max-h-[calc(80vh-180px)]">
                {/* 게시판 추가 버튼 */}
                <button
                  onClick={() => setShowAddForm(!showAddForm)}
                  className="w-full mb-6 px-6 py-3 rounded-lg font-semibold bg-green-500 hover:bg-green-600 text-white transition-colors flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={showAddForm ? "M6 18L18 6M6 6l12 12" : "M12 4v16m8-8H4"} />
                  </svg>
                  {showAddForm ? '취소' : '게시판 추가'}
                </button>

                {/* 게시판 추가 폼 */}
                <AnimatePresence>
                  {showAddForm && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 mb-6 overflow-hidden"
                    >
                      <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        새 게시판 추가
                      </h3>
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            게시판 이름
                          </label>
                          <input
                            type="text"
                            placeholder="예: NIA 사업공고"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            게시판 URL
                          </label>
                          <input
                            type="url"
                            placeholder="https://..."
                            value={formData.url}
                            onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            부처명
                          </label>
                          <input
                            type="text"
                            placeholder="예: 한국지능정보사회진흥원"
                            value={formData.department}
                            onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                          />
                        </div>
                        <button
                          onClick={handleAddBoard}
                          disabled={analyzing}
                          className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {analyzing ? '분석 중...' : '등록하기'}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* 등록된 게시판 목록 */}
                <div>
                  <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    등록된 게시판
                  </h3>

                  {boards.length === 0 ? (
                    <div className="text-center py-16 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                      <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <p className="text-gray-500 font-medium mb-2">등록된 게시판이 없습니다</p>
                      <p className="text-sm text-gray-400">위의 &quot;게시판 추가&quot; 버튼을 눌러 게시판을 등록해보세요</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4">
                      {boards.map((board) => (
                        <motion.div
                          key={board.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="bg-white border-2 border-gray-200 rounded-xl p-5 hover:shadow-lg hover:border-blue-300 transition-all"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-3 mb-2">
                                <h4 className="text-lg font-bold text-gray-800 truncate">
                                  {board.name}
                                </h4>
                                {board.isActive && (
                                  <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
                                    활성
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-gray-600 mb-2 flex items-center gap-2">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                </svg>
                                {board.department}
                              </p>
                              <p className="text-xs text-gray-400 truncate flex items-center gap-2">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                </svg>
                                {board.url}
                              </p>
                            </div>
                            <div className="flex flex-col gap-2">
                              <button
                                onClick={() => {
                                  loadSnapshots(board.id);
                                  setShowBoardManagement(false);
                                }}
                                className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                              >
                                공고 확인
                              </button>
                              <button
                                onClick={() => handleDeleteBoard(board.id)}
                                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                              >
                                삭제
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 공고 상세 모달 */}
      <AnimatePresence>
        {selectedNotice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedNotice(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-lg shadow-xl max-w-2xl w-full overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 모달 헤더 */}
              <div className="bg-gradient-to-r from-blue-500 to-blue-600 p-6 text-white">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">신규 공고 상세</h2>
                  <button
                    onClick={() => setSelectedNotice(null)}
                    className="text-white hover:text-gray-200 transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* 모달 내용 */}
              <div className="p-6">
                <div className="space-y-4">
                  {/* 게시판 이름 */}
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      게시판
                    </label>
                    <p className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      {selectedNotice.boardName}
                    </p>
                  </div>

                  {/* 공고 제목 */}
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      공고 제목
                    </label>
                    <p className="text-lg font-semibold text-gray-800">
                      {selectedNotice.title}
                    </p>
                  </div>

                  {/* 게시일 */}
                  {selectedNotice.date && (
                    <div>
                      <label className="block text-sm font-medium text-gray-500 mb-1">
                        게시일
                      </label>
                      <p className="text-gray-800 flex items-center gap-2">
                        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {selectedNotice.date}
                      </p>
                    </div>
                  )}

                  {/* 발견 시간 */}
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      발견 시간
                    </label>
                    <p className="text-gray-800 flex items-center gap-2">
                      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {new Date(selectedNotice.discoveredAt).toLocaleString('ko-KR')}
                    </p>
                  </div>

                  {/* URL */}
                  {(() => {
                    const absoluteUrl = getAbsoluteUrl(selectedNotice.boardUrl, selectedNotice.url);
                    return absoluteUrl && (
                      <div>
                        <label className="block text-sm font-medium text-gray-500 mb-1">
                          공고 URL
                        </label>
                        <a
                          href={absoluteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline break-all flex items-center gap-2"
                        >
                          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                          <span className="text-sm">{absoluteUrl}</span>
                        </a>
                      </div>
                    );
                  })()}
                </div>

                {/* 확인 버튼 */}
                <div className="mt-6 pt-6 border-t border-gray-200">
                  <button
                    onClick={() => handleMarkAsRead(selectedNotice.id)}
                    className="w-full px-6 py-3 bg-green-500 hover:bg-green-600 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    확인했어요
                  </button>
                  <p className="text-center text-sm text-gray-500 mt-3">
                    확인하면 이 공고가 목록에서 제거됩니다
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 선택된 게시판의 스냅샷 모달 */}
      <AnimatePresence>
        {selectedBoard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedBoard(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[80vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 모달 헤더 */}
              <div className="bg-gray-50 p-6 border-b flex items-center justify-between">
                <h2 className="text-2xl font-bold text-gray-800">
                  최근 공고 ({snapshots.length})
                </h2>
                <button
                  onClick={() => setSelectedBoard(null)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* 모달 내용 */}
              <div className="p-6 overflow-y-auto max-h-[calc(80vh-140px)]">
                {snapshots.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    아직 공고가 없습니다.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {snapshots.map((snapshot) => (
                      <div
                        key={snapshot.id}
                        className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            {snapshot.isNew && (
                              <span className="px-2 py-1 bg-red-100 text-red-800 text-xs font-semibold rounded mr-2">
                                NEW
                              </span>
                            )}
                            <h3 className="font-semibold text-gray-800 mb-1">
                              {snapshot.url ? (
                                <a
                                  href={snapshot.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 hover:underline"
                                >
                                  {snapshot.title}
                                </a>
                              ) : (
                                snapshot.title
                              )}
                            </h3>
                            {snapshot.date && (
                              <p className="text-sm text-gray-500">게시일: {snapshot.date}</p>
                            )}
                          </div>
                          <div className="text-xs text-gray-400 ml-4">
                            {new Date(snapshot.lastSeenAt).toLocaleString('ko-KR')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <BottomNavigation />
    </div>
  );
}
