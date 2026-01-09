"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import * as XLSX from 'xlsx';
import FileUpload from '@/components/FileUpload';
import DataTable from '@/components/DataTable';
import BottomNavigation from '@/components/BottomNavigation';
import { AttendanceRecord, EmailRecord } from '@/types';

export default function AttendanceNotifier() {
  const router = useRouter();
  const [records, setRecords] = useState<EmailRecord[]>([]);
  const [isSending, setIsSending] = useState(false);

  const handleFileSelect = async (file: File) => {
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet) as AttendanceRecord[];

      // 컬럼 검증
      if (jsonData.length === 0) {
        alert('엑셀 파일에 데이터가 없습니다.');
        return;
      }

      const firstRow = jsonData[0];
      const requiredColumns = ['이름', '이메일', '근태불량내역'];
      const missingColumns = requiredColumns.filter(col => !(col in firstRow));

      if (missingColumns.length > 0) {
        alert(`필수 컬럼이 누락되었습니다: ${missingColumns.join(', ')}\n\n필요한 컬럼: ${requiredColumns.join(', ')}`);
        return;
      }

      // 이메일 유효성 검사
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const invalidRecords = jsonData.filter(record => !emailRegex.test(record.이메일));

      if (invalidRecords.length > 0) {
        const confirmProceed = confirm(
          `${invalidRecords.length}개의 유효하지 않은 이메일 주소가 발견되었습니다.\n계속 진행하시겠습니까?`
        );
        if (!confirmProceed) return;
      }

      // EmailRecord로 변환
      const emailRecords: EmailRecord[] = jsonData.map(record => ({
        ...record,
        status: 'pending' as const,
      }));

      setRecords(emailRecords);
    } catch (error) {
      console.error('파일 읽기 오류:', error);
      alert('파일을 읽는 중 오류가 발생했습니다. 올바른 엑셀 파일인지 확인해주세요.');
    }
  };

  const handleSendEmails = async () => {
    if (records.length === 0) {
      alert('발송할 데이터가 없습니다.');
      return;
    }

    const confirmSend = confirm(
      `총 ${records.length}명에게 이메일을 발송하시겠습니까?`
    );

    if (!confirmSend) return;

    setIsSending(true);

    try {
      // 모든 레코드를 'sending' 상태로 변경
      setRecords(prev => prev.map(r => ({ ...r, status: 'sending' as const })));

      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          records: records.map(({ 이름, 이메일, 근태불량내역 }) => ({
            이름,
            이메일,
            근태불량내역,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '이메일 발송에 실패했습니다.');
      }

      // 결과에 따라 상태 업데이트
      setRecords(prev => prev.map((record, index) => {
        const result = data.results[index];
        return {
          ...record,
          status: result.success ? 'success' as const : 'failed' as const,
          error: result.error,
        };
      }));

      const successCount = data.results.filter((r: { success: boolean }) => r.success).length;
      const failCount = data.results.length - successCount;

      alert(
        `이메일 발송이 완료되었습니다.\n성공: ${successCount}건\n실패: ${failCount}건`
      );

    } catch (error) {
      console.error('이메일 발송 오류:', error);
      alert(error instanceof Error ? error.message : '이메일 발송 중 오류가 발생했습니다.');

      // 실패한 경우 모든 레코드를 failed 상태로 변경
      setRecords(prev => prev.map(r => ({
        ...r,
        status: 'failed' as const,
        error: error instanceof Error ? error.message : '알 수 없는 오류'
      })));
    } finally {
      setIsSending(false);
    }
  };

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
            onClick={() => router.push('/home')}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span className="text-sm font-medium">뒤로</span>
          </motion.button>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            스마트 근태 알리미
          </h1>
          <p className="text-sm text-gray-600">
            엑셀 파일을 업로드하여 이메일을 일괄 발송하세요
          </p>
        </motion.div>

        <div className="space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.4 }}
          >
            <FileUpload onFileSelect={handleFileSelect} />
          </motion.div>

          {/* Data Table */}
          {records.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-4"
            >
              <div>
                <h2 className="text-lg font-bold text-gray-900">업로드된 데이터</h2>
                <p className="text-xs text-gray-600 mt-1">
                  총 <span className="font-semibold text-primary">{records.length}명</span>
                </p>
              </div>

              <DataTable data={records} />

              {/* Send Button */}
              <button
                onClick={handleSendEmails}
                disabled={isSending}
                style={{
                  backgroundColor: isSending ? 'rgba(59, 130, 246, 0.5)' : '#3B82F6',
                }}
                className={`
                  w-full px-6 py-4 rounded-xl font-semibold text-base text-white
                  transition-all duration-200
                  ${isSending
                    ? 'cursor-not-allowed'
                    : 'hover:opacity-90 active:scale-[0.98] shadow-lg'
                  }
                `}
              >
                {isSending ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    발송 중...
                  </span>
                ) : (
                  '전체 메일 발송'
                )}
              </button>
            </motion.div>
          )}
        </div>
      </div>

      <BottomNavigation />
    </motion.div>
  );
}
