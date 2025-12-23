import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { AttendanceRecord } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const { records } = await request.json() as { records: AttendanceRecord[] };

    if (!records || !Array.isArray(records) || records.length === 0) {
      return NextResponse.json(
        { error: '유효한 데이터가 없습니다.' },
        { status: 400 }
      );
    }

    // 환경 변수 확인
    const gmailUser = process.env.GMAIL_USER;
    const gmailPassword = process.env.GMAIL_APP_PASSWORD;

    if (!gmailUser || !gmailPassword) {
      return NextResponse.json(
        { error: '이메일 설정이 올바르지 않습니다. 환경 변수를 확인해주세요.' },
        { status: 500 }
      );
    }

    // nodemailer transporter 설정
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailPassword,
      },
    });

    // 이메일 발송 결과
    const results = await Promise.allSettled(
      records.map(async (record) => {
        const mailOptions = {
          from: gmailUser,
          to: record.이메일,
          subject: '[근태 소명 요청] 근태 불량 내역 확인 요청',
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background-color: #4a5568; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
                .content { background-color: #f7fafc; padding: 30px; border: 1px solid #e2e8f0; }
                .highlight { background-color: #fff; padding: 15px; border-left: 4px solid #4299e1; margin: 20px 0; }
                .footer { background-color: #edf2f7; padding: 15px; text-align: center; font-size: 12px; color: #718096; border-radius: 0 0 8px 8px; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h2>근태 소명 요청</h2>
                </div>
                <div class="content">
                  <p><strong>${record.이름}</strong> 님, 안녕하세요.</p>
                  <p>인사팀에서 귀하의 근태 내역을 확인한 결과, 아래와 같은 근태 불량 내역이 확인되었습니다.</p>

                  <div class="highlight">
                    <strong>근태 불량 내역:</strong><br>
                    ${record.근태불량내역}
                  </div>

                  <p>해당 내역에 대한 소명 자료를 회신해 주시기 바랍니다.</p>
                  <p>소명 자료는 본 메일에 회신하시거나, 인사팀으로 직접 제출해 주시면 됩니다.</p>

                  <p style="margin-top: 30px;">감사합니다.</p>
                  <p><strong>인사팀 드림</strong></p>
                </div>
                <div class="footer">
                  본 메일은 발신 전용입니다. 문의사항은 인사팀으로 연락 부탁드립니다.
                </div>
              </div>
            </body>
            </html>
          `,
        };

        await transporter.sendMail(mailOptions);
        return { email: record.이메일, success: true };
      })
    );

    // 결과 집계
    const summary = results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return {
          email: records[index].이메일,
          success: true,
        };
      } else {
        return {
          email: records[index].이메일,
          success: false,
          error: result.reason?.message || '알 수 없는 오류',
        };
      }
    });

    return NextResponse.json({
      message: '이메일 발송이 완료되었습니다.',
      results: summary,
    });

  } catch (error) {
    console.error('이메일 발송 오류:', error);
    return NextResponse.json(
      { error: '이메일 발송 중 오류가 발생했습니다.', details: error instanceof Error ? error.message : '알 수 없는 오류' },
      { status: 500 }
    );
  }
}
