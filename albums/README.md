# 앨범 사진 넣는 곳

앨범마다 폴더 하나를 만드세요. 예시는 `_example` 폴더를 참고하되, 실제 앨범 폴더 이름은 `_`로 시작하지 않게 만듭니다.

```text
albums/
└─ 2026-seoul/
   ├─ album.json
   ├─ DSC_1001.JPG
   └─ DSC_1002.JPG
```

빌드는 하위 폴더의 JPG, JPEG, PNG, WebP, AVIF 파일을 이름 순으로 정렬합니다. 사진별 제목과 설명은 `album.json`의 `photos` 항목에서 선택적으로 지정할 수 있습니다.
