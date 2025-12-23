"use client";

import { useState } from 'react';
import * as XLSX from 'xlsx';
import FileUpload from '@/components/FileUpload';
import DataTable from '@/components/DataTable';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AttendanceRecord, EmailRecord } from '@/types';

export default function Home() {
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
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            근태 소명 요청 이메일 발송 시스템
          </h1>
          <p className="text-gray-600">
            엑셀 파일을 업로드하여 직원들에게 근태 소명 요청 이메일을 일괄 발송합니다.
          </p>
        </div>

        <div className="space-y-6">
          <FileUpload onFileSelect={handleFileSelect} />

          {records.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>업로드된 데이터</CardTitle>
                <CardDescription>
                  총 {records.length}명의 데이터가 로드되었습니다.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DataTable data={records} />

                <div className="mt-6 flex justify-end">
                  <Button
                    onClick={handleSendEmails}
                    disabled={isSending}
                    size="lg"
                    className="w-full sm:w-auto"
                  >
                    {isSending ? '발송 중...' : '전체 메일 발송'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="bg-blue-50 border-blue-200">
            <CardHeader>
              <CardTitle className="text-blue-900">사용 안내</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-blue-800 space-y-2">
              <p>1. 엑셀 파일은 다음 컬럼을 포함해야 합니다: <strong>이름, 이메일, 근태불량내역</strong></p>
              <p>2. 이메일 주소는 유효한 형식이어야 합니다.</p>
              <p>3. 환경 변수(.env.local)에 Gmail 설정이 필요합니다.</p>
              <p>4. 발송 버튼 클릭 시 모든 직원에게 일괄 발송됩니다.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
