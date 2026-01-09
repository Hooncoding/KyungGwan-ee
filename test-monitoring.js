// 터미널에서 실행: node test-monitoring.js
// 모니터링 상태를 확인하는 테스트 스크립트

async function testMonitoring() {
  console.log('\n=== 모니터링 상태 테스트 시작 ===\n');

  // 1. 모니터링 시작
  console.log('1. 모니터링 시작 요청...');
  const startResponse = await fetch('http://localhost:3000/api/realtime-monitor/toggle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enable: true }),
  });
  const startData = await startResponse.json();
  console.log('   결과:', startData);

  // 2. 상태 확인
  console.log('\n2. 상태 확인...');
  const statusResponse1 = await fetch('http://localhost:3000/api/realtime-monitor/status');
  const statusData1 = await statusResponse1.json();
  console.log('   결과:', statusData1);

  // 3. 3초 대기
  console.log('\n3. 3초 대기 중...');
  await new Promise(resolve => setTimeout(resolve, 3000));

  // 4. 다시 상태 확인 (hot reload simulation)
  console.log('\n4. 다시 상태 확인 (DB에서 복원되어야 함)...');
  const statusResponse2 = await fetch('http://localhost:3000/api/realtime-monitor/status');
  const statusData2 = await statusResponse2.json();
  console.log('   결과:', statusData2);

  console.log('\n=== 테스트 완료 ===\n');
}

testMonitoring().catch(console.error);
