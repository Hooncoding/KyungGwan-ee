"use client";

import { EmailRecord } from '@/types';

interface DataTableProps {
  data: EmailRecord[];
}

export default function DataTable({ data }: DataTableProps) {
  const getStatusConfig = (status: EmailRecord['status']) => {
    switch (status) {
      case 'pending':
        return { text: '발송 대기', className: 'bg-gray-100 text-gray-700' };
      case 'sending':
        return { text: '발송 중', className: 'bg-blue-100 text-blue-700' };
      case 'success':
        return { text: '발송 완료', className: 'bg-green-100 text-green-700' };
      case 'failed':
        return { text: '발송 실패', className: 'bg-red-100 text-red-700' };
      default:
        return { text: '알 수 없음', className: 'bg-gray-100 text-gray-700' };
    }
  };

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
        <div className="flex flex-col items-center gap-3">
          <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="text-sm font-medium text-gray-500">데이터가 없습니다</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((record, index) => {
        const statusConfig = getStatusConfig(record.status);
        return (
          <div key={index} className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-semibold text-gray-600">
                  {index + 1}
                </span>
                <span className="font-bold text-gray-900">{record.이름}</span>
              </div>
              <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold ${statusConfig.className}`}>
                {statusConfig.text}
              </span>
            </div>

            <div className="space-y-2">
              <div>
                <p className="text-xs text-gray-500 mb-0.5">이메일</p>
                <p className="text-sm text-gray-900">{record.이메일}</p>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-0.5">근태불량내역</p>
                <p className="text-sm text-gray-900">{record.근태불량내역}</p>
              </div>

              {record.error && (
                <div className="mt-2 pt-2 border-t border-red-100">
                  <p className="text-xs text-red-600 font-medium">
                    {record.error}
                  </p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
