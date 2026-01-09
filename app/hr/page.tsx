"use client";

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { motion } from 'framer-motion';
import BottomNavigation from '@/components/BottomNavigation';

export default function HR() {
  const router = useRouter();
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);

  const features = [
    {
      id: 1,
      title: '정부 공고 알리미',
      description: '관심있는 정부 부처에 사업 공고가 오면 알림을 드려요!',
      path: '/hr/government-notice',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
      ),
    },
    {
      id: 2,
      title: '실시간 정부 공고 알리미',
      description: '10분마다 자동으로 크롤링해서 새 공고를 실시간 알림해드려요!',
      path: '/hr/realtime-notice',
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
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
            인사 관리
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
