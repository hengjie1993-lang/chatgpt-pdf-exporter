# ChatGPT to PDF Exporter

**ChatGPT 대화를 이미지·링크·코드 블록·표·첨부 파일·생각 과정까지 그대로 보존해 깔끔하고 검색 가능한 PDF로 내보냅니다. 100% 로컬 실행, 무료, 오픈 소스, API 키·로그인 불필요.**

[English](../README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [한국어](README.ko.md)

![Chrome / Edge · MV3 · MIT](https://img.shields.io/badge/browsers-Chrome%20%7C%20Edge-4285F4?logo=googlechrome&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Privacy: 100% local](https://img.shields.io/badge/privacy-100%25%20local-success)

## 미리보기

입력창 바로 위, 화면 오른쪽 아래에 내보내기 버튼이 항상 표시되어 긴 대화 끝까지 스크롤할 필요가 없습니다.

![페이지 내 버튼](../assets/demo.png)

PDF는 ChatGPT 화면과 가깝게 출력됩니다. 사용자 메시지는 오른쪽 정렬 회색 말풍선, 답변은 전체 너비, 코드는 연회색 배경, 이미지는 테두리 없이 배치됩니다.

![PDF 미리보기](../assets/sample-page.png)

[샘플 PDF 다운로드(가상 대화)](../assets/sample-export.pdf)

## 주요 기능

- **완전한 내용**: 질문·답변·Markdown·표·코드·링크·첨부 파일·생각 과정 모두 보존
- **모든 이미지 내장**: 업로드 이미지(`blob:` 포함), 인라인, 생성 이미지, 외부 CDN 이미지를 백그라운드에서 가져와 base64로 내장; `srcset` 대체 및 canvas 복구 지원
- **겹침 없는 레이아웃**: 절대 위치, 음수 여백, 변형을 제거해 이미지와 글자가 겹치지 않음
- **두 가지 테마**: *Native*(웹 화면 재현) 및 *Document*(표지·목차 포함 보관용)
- **선택 내보내기**: 원하는 메시지만 체크해서 PDF 생성
- **완전한 프라이버시**: 외부 서버 전송, 텔레메트리, API 키 없음

## 설치 (Chrome / Edge)

1. 이 저장소를 다운로드해 압축 해제(또는 `git clone`)
2. `chrome://extensions` 또는 `edge://extensions` 열기
3. 우측 상단 **개발자 모드** 켜기
4. **압축 해제된 확장 프로그램 로드**를 누르고 `manifest.json`이 바로 들어 있는 폴더(저장소 루트) 선택
5. [chatgpt.com](https://chatgpt.com)을 새로고침하고 대화 열기

## 사용법

- **원클릭**: 오른쪽 아래 «Export PDF» 클릭 → 팝업 없이 바로 다운로드
- **일부만 내보내기**: «Select content»에서 메시지를 선택한 뒤 «Export selected»
- **설정**: 도구 모음 아이콘에서 테마, 표지, 목차, 생각 과정, 코드 강조, 용지(A4 / Letter), 글자 크기 조정

> 내보내는 동안 브라우저에 «확장 프로그램을 디버깅 중입니다»가 잠시 표시될 수 있습니다. 벡터 PDF 생성을 위한 정상적인 알림입니다.

## 개인정보 및 권한

대화 내용은 브라우저 밖으로 나가지 않습니다. 자세한 내용은 [PRIVACY.md](PRIVACY.md), 문제 해결은 [FAQ.md](FAQ.md)를 참고하세요.

## 라이선스

[MIT](../LICENSE) · 기여 환영: [CONTRIBUTING.md](../CONTRIBUTING.md)

---

⭐ 도움이 되었다면 Star를 남겨 주세요.
