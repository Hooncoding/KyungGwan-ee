export interface AttendanceRecord {
  이름: string;
  이메일: string;
  근태불량내역: string;
}

export interface EmailRecord extends AttendanceRecord {
  status: 'pending' | 'sending' | 'success' | 'failed';
  error?: string;
}
