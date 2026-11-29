# dmk 自建弹幕库

B站格式弹幕 XML 的镜像库。官方弹幕（爱奇艺/腾讯/B站）和第三方弹幕（dm3 接口）都存成静态文件，
壳里只要把这个库的根地址当弹幕源，就不再受公共库高峰期 503 影响。

## 根地址（壳里填这个）

```
https://gaijinxiang.github.io/danmaku-lib/dmk
```

被墙时用 gh-proxy：

```
https://gh-proxy.com/https://raw.githubusercontent.com/gaijinxiang/danmaku-lib/main/dmk
```

## 文件命名（和源里一致）

| 文件 | 含义 |
|---|---|
| `iq_<crc32(剧名 8位hex)>_<集>.xml` | 爱奇艺官方弹幕 |
| `tx_<vid>.xml` | 腾讯官方弹幕 |
| `bl_<cid>.xml` | B站弹幕 |
| `dm3_<tag>_<crc32(剧名)>_<集>.xml` | 第三方弹幕镜像，tag = youku/qq/iqiyi/imgo |

## 加片

改 `dmk/targets.json`，然后跑 `python3 dmk_build.py`（读 `dmk/targets.json`、可选 `dmk/providers.json`），
提交后 Pages 自动更新。

```json
[
  {"type": "iq",  "name": "白月梵星", "eps": [1,2,3]},
  {"type": "tx",  "vid": "abcdefg1234567890"},
  {"type": "bl",  "cid": 40382957221},
  {"type": "dm3", "name": "凡人修仙传", "tag": "youku", "eps": [1,2]}
]
```

## 定时抓

`ci/dmk.yml` 是 GitHub Actions 配置，粘到仓库 `.github/workflows/dmk.yml` 后每 6 小时自动补新集。
（本库是用 OAuth 免密推的，token 没有 workflow 权限，所以得你在网页上贴一次。）

## 清单

`index.json`：每个文件对应的类型、集号、条数、字节数。
