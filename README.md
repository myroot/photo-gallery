# 사진 기록

GitHub Pages에서 서버 없이 동작하는 정적 사진 앨범입니다. 사진을 앨범 폴더에 넣고 push하면 GitHub Actions가 파일 목록, 표준 EXIF, Nikon Picture Control 정보를 정적 JSON으로 만들고 사이트를 배포합니다.

## 사진과 앨범 업로드 방법

### 1. 앨범 폴더 만들기

`albums` 아래에 앨범마다 폴더 하나를 만듭니다. 폴더 이름은 URL 일부로 사용되므로 영문 소문자, 숫자, 하이픈 조합을 권장합니다.

```text
albums/
└─ 2026-jeju/
   ├─ album.json
   ├─ DSC_1001.JPG
   ├─ DSC_1002.JPG
   └─ DSC_1003.JPG
```

폴더 이름이 `_` 또는 `.`으로 시작하면 빌드에서 제외됩니다. `_example` 폴더는 설정 예시일 뿐 실제 앨범으로 공개되지 않습니다.

### 2. 사진 넣기

앨범 폴더 안에 JPG, JPEG, PNG, WebP 또는 AVIF 사진을 넣습니다. 실제 Nikon JPEG를 넣으면 표준 EXIF와 Nikon Picture Control을 자동으로 추출하므로 촬영 정보를 JSON에 직접 작성할 필요가 없습니다.

사진은 파일명의 숫자를 고려한 이름 순서로 표시됩니다. 원하는 순서가 있다면 다음처럼 파일명 앞에 번호를 붙이는 것이 가장 확실합니다.

```text
01-seongsan.JPG
02-coast-road.JPG
03-sunset.JPG
```

### 3. 최소 `album.json` 작성하기

같은 폴더에 UTF-8 형식의 `album.json` 파일을 만들고 아래 내용을 작성합니다.

```json
{
  "title": "2026 제주",
  "description": "제주에서 촬영한 사진",
  "date": "JEJU · 2026",
  "order": 10,
  "cover": "DSC_1001.JPG"
}
```

각 항목의 의미는 다음과 같습니다.

| 항목 | 필수 | 설명 |
| --- | --- | --- |
| `title` | 선택 | 화면에 표시할 앨범 제목입니다. 생략하면 폴더 이름을 사용합니다. |
| `description` | 선택 | 앨범 설명입니다. |
| `date` | 선택 | 앨범 제목 위에 표시할 날짜나 장소입니다. |
| `order` | 선택 | 앨범 순서입니다. 숫자가 작을수록 먼저 표시됩니다. |
| `cover` | 선택 | 대표 사진의 정확한 파일명입니다. 생략하면 첫 사진을 사용합니다. |

파일명은 대소문자를 포함해 실제 사진 이름과 정확하게 일치해야 합니다.

### 4. 필요한 사진에만 제목과 설명 추가하기

사진마다 제목과 설명을 작성할 필요는 없습니다. 별도 설정이 없는 사진은 파일명을 제목으로 사용하고 설명은 비워 둡니다. 필요한 사진만 `photos`에 추가합니다.

```json
{
  "title": "2026 제주",
  "description": "제주에서 촬영한 사진",
  "date": "JEJU · 2026",
  "order": 10,
  "cover": "DSC_1001.JPG",
  "photos": {
    "DSC_1001.JPG": {
      "title": "성산일출봉",
      "caption": "아침에 촬영한 사진",
      "alt": "바다에서 바라본 성산일출봉"
    },
    "DSC_1003.JPG": {
      "title": "제주 해안도로",
      "caption": "해가 지기 전 촬영",
      "alt": "노을이 보이는 제주 해안도로"
    }
  }
}
```

- `title`: 사진 아래에 표시할 제목
- `caption`: 사진 설명
- `alt`: 화면 읽기 도구를 위한 이미지 설명

`DSC_1002.JPG`처럼 `photos`에 작성하지 않은 파일도 앨범에는 정상적으로 표시됩니다. 전체 설정 예시는 [`albums/_example/album.json`](albums/_example/album.json)을 참고하세요.

### 5. GitHub에 올리기

변경 내용을 `main` 브랜치에 push합니다.

```bash
git add albums/
git commit -m "Add 2026 Jeju album"
git push origin main
```

push가 완료되면 GitHub Actions가 사진 목록과 EXIF JSON을 생성하고 GitHub Pages에 자동으로 배포합니다. 진행 상태는 GitHub 저장소의 `Actions` 탭에서 확인할 수 있습니다.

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
