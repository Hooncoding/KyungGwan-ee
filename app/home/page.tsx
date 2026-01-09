"use client";

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { motion } from 'framer-motion';
import BottomNavigation from '@/components/BottomNavigation';

export default function Home() {
  const router = useRouter();
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);

  const features = [
    {
      id: 1,
      title: '스마트 근태 알리미',
      description: '근태 이슈가 발생한 직원에게 자동으로 소명 요청 메일을 보내드려요',
      path: '/home/attendance-notifier',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      id: 2,
      title: '스마트 근태 모니터링',
      description: '출입 단말기에 기록된 시간을 바탕으로 근무 중 근태 이슈를 조사해드려요',
      path: '/home/attendance-monitoring',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      id: 3,
      title: '근태 공지 작성 비서',
      description: '근태 관련 공지 초안을 작성하고 회사 게시판에 자동 공고해드려요',
      path: '/home/attendance-notice',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
        </svg>
      ),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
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
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            근태 관리
          </h1>
          <p className="text-sm text-gray-600">
            원하는 기능을 선택하세요
          </p>
        </motion.div>

        {/* Feature Cards */}
        <div className="space-y-4">
          {features.map((feature, index) => {
            const isHovered = hoveredCard === feature.id;
            const isOtherHovered = hoveredCard !== null && hoveredCard !== feature.id;

            return (
              <motion.button
                key={feature.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: 0.1 + index * 0.1,
                  duration: 0.4,
                  ease: [0.22, 1, 0.36, 1],
                }}
                whileTap={{ scale: 0.98 }}
                onClick={() => router.push(feature.path)}
                onMouseEnter={() => setHoveredCard(feature.id)}
                onMouseLeave={() => setHoveredCard(null)}
                className={`
                  w-full bg-white rounded-xl border p-6 text-left
                  transition-all duration-200
                  ${isHovered
                    ? 'border-primary shadow-lg scale-[1.02]'
                    : isOtherHovered
                    ? 'border-gray-200 opacity-60'
                    : 'border-gray-200 shadow-sm hover:border-gray-300'
                  }
                `}
                style={{
                  borderColor: isHovered ? '#3B82F6' : undefined,
                }}
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`
                      flex-shrink-0 w-14 h-14 rounded-xl flex items-center justify-center
                      transition-colors duration-200
                      ${isHovered ? 'bg-blue-50' : 'bg-gray-50'}
                    `}
                    style={{
                      backgroundColor: isHovered ? '#EFF6FF' : undefined,
                      color: isHovered ? '#3B82F6' : '#6B7280',
                    }}
                  >
                    {feature.icon}
                  </div>
                  <div className="flex-1">
                    <h3
                      className={`
                        text-lg font-bold mb-1
                        transition-colors duration-200
                        ${isHovered ? 'text-primary' : 'text-gray-900'}
                      `}
                      style={{
                        color: isHovered ? '#3B82F6' : undefined,
                      }}
                    >
                      {feature.title}
                    </h3>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                  <div className="flex-shrink-0">
                    <svg
                      className={`
                        w-5 h-5 transition-all duration-200
                        ${isHovered ? 'text-primary translate-x-1' : 'text-gray-400'}
                      `}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      <BottomNavigation />
    </motion.div>
  );
}
