# 빛의 기록

GitHub Pages에서 서버 없이 동작하는 정적 사진 앨범입니다. 사진을 앨범 폴더에 넣고 push하면 GitHub Actions가 파일 목록, 표준 EXIF, Nikon Picture Control 정보를 정적 JSON으로 만들고 사이트를 배포합니다.

## 새 앨범 추가

1. `albums/앨범이름/` 폴더를 만듭니다.
2. JPG 사진과 `album.json`을 넣습니다. 설정 형식은 `albums/_example/album.json`을 참고합니다.
3. `main` 브랜치에 push합니다.

폴더 이름이 `_`로 시작하면 빌드에서 제외됩니다. 사진 파일은 이름의 숫자 순서대로 표시됩니다.

## 로컬 확인

```bash
pnpm install
pnpm run build
pnpm run dev
```

브라우저에서 `http://127.0.0.1:4173`을 엽니다.

## 추출되는 정보

- 카메라 제조사·모델과 렌즈 모델
- 조리개, 셔터 속도, ISO, 초점 거리, 노출 보정, 촬영 시각
- Nikon Picture Control v1/v2/v3의 이름, Base, Quick Adjust, Sharpness, Mid-range Sharpness, Clarity, Contrast, Brightness, Saturation, Hue, Filter 및 Toning 설정

GPS와 카메라 시리얼 번호는 공개 JSON에 포함하지 않습니다. 다만 배포되는 사진 파일 자체에는 기존 EXIF가 남으므로 위치 정보를 완전히 숨겨야 한다면 업로드 전에 GPS 메타데이터를 제거하세요.

## GitHub Pages 설정

저장소의 `Settings → Pages → Build and deployment → Source`에서 `GitHub Actions`를 선택합니다. 이후 `main` push마다 자동 배포됩니다.
