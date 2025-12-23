"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { EmailRecord } from '@/types';

interface DataTableProps {
  data: EmailRecord[];
}

export default function DataTable({ data }: DataTableProps) {
  const getStatusBadge = (status: EmailRecord['status']) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary">발송 대기</Badge>;
      case 'sending':
        return <Badge variant="default" className="bg-blue-500">발송 중</Badge>;
      case 'success':
        return <Badge variant="default" className="bg-green-500">발송 완료</Badge>;
      case 'failed':
        return <Badge variant="destructive">발송 실패</Badge>;
      default:
        return <Badge variant="secondary">알 수 없음</Badge>;
    }
  };

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[100px]">번호</TableHead>
            <TableHead>이름</TableHead>
            <TableHead>이메일</TableHead>
            <TableHead>근태불량내역</TableHead>
            <TableHead className="w-[120px]">상태</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                데이터가 없습니다
              </TableCell>
            </TableRow>
          ) : (
            data.map((record, index) => (
              <TableRow key={index}>
                <TableCell className="font-medium">{index + 1}</TableCell>
                <TableCell>{record.이름}</TableCell>
                <TableCell>{record.이메일}</TableCell>
                <TableCell className="max-w-md truncate" title={record.근태불량내역}>
                  {record.근태불량내역}
                </TableCell>
                <TableCell>
                  {getStatusBadge(record.status)}
                  {record.error && (
                    <p className="text-xs text-red-500 mt-1" title={record.error}>
                      {record.error}
                    </p>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
