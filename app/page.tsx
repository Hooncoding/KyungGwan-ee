"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

export default function WelcomePage() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.push('/home');
    }, 3000);

    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4"
      style={{ backgroundColor: '#3B82F6' }}
    >
      <div className="flex flex-col items-center space-y-6">
        {/* 로고 이미지 */}
        <div className="w-48 h-48 relative">
          <Image
            src="/logo.png"
            alt="경관이 로고"
            fill
            className="object-contain"
            priority
          />
        </div>

        {/* 앱 이름 */}
        <h1 className="text-4xl font-bold text-white">
          경관이
        </h1>

        {/* 앱 부제목 */}
        <p className="text-lg text-white font-medium">
          우리 회사 경영 관리 AI 비서
        </p>

        {/* 로딩 애니메이션 */}
        <div className="mt-8">
          <div className="flex space-x-2">
            <div
              className="w-3 h-3 rounded-full animate-bounce"
              style={{ backgroundColor: '#FFFFFF', animationDelay: '0ms' }}
            ></div>
            <div
              className="w-3 h-3 rounded-full animate-bounce"
              style={{ backgroundColor: '#FFFFFF', animationDelay: '150ms' }}
            ></div>
            <div
              className="w-3 h-3 rounded-full animate-bounce"
              style={{ backgroundColor: '#FFFFFF', animationDelay: '300ms' }}
            ></div>
          </div>
        </div>
      </div>
    </div>
  );
}
