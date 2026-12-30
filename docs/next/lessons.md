# GeoDa 逐章课堂实验

[English](lessons.en.md) · [文档首页](README.md)

[M12 双卷练习册](results/m12/m12-classroom.html)提供 33 章和 39 组进阶参数。[M12 对照报告](m12-brushing-and-clustering.md)覆盖 1.01、1.07、1.08 的移动选框、2.04 的坐标复现和 2.11 的区域约束。

[M11 双卷练习册](results/m11/m11-classroom.html)可查 33 章和 31 组进阶参数。[M11 对照报告](m11-large-samples.md)列出 1.21、2.04、2.07、2.08、2.11 的新操作与差异。

[M10 进阶课堂实验](m10-advanced-exercises.md)提供第 1 卷第 6 章与第 2 卷第 4、8、11 章的参数组合、对照结果与限制。

[M9 双端课堂练习](m9-chapter-walkthroughs.md)已增加 22 章真实界面验证。下表保留 M7、M8 计算基线与独立复算方法。

按 Luc Anselin [第一卷](https://lanselin.github.io/introbook_vol1/) 的 21 个编号章节和[第二卷](https://lanselin.github.io/introbook_vol2/) 的 12 个编号章节各安排一次实验。中文标题概括本次任务。每章的教材链接、数据、步骤、判分值和教学范围都在[离线目录](../../tests/lessons/catalog.json)。不计前言和参考文献。案例使用仓库里的样本，同一章其他数据和参数可能给出不同答案。

| 标记 | 章数 | 通过后能确认什么 |
| --- | ---: | --- |
| ui | 11 | 已有 Desktop 与 Web 集成测试记录了指定操作，按章复查结果。多章可引用同一次联动或导入测试。 |
| core | 3 | [Rust 示例](../../crates/core/examples/lessons.rs) 调用生产计算模块得到预期结果。没有逐项点击菜单。 |
| lab | 19 | [课堂脚本](../../tests/lessons/lab.py) 在样本或生产模块计算结果上完成补充实验。可能只覆盖教材算法的一个步骤。 |

通过全部实验代表每章至少有一项可复算的检查。产品功能覆盖须按每章的 `limit` 解读。例如 1.09 检查两个时期的配对变化，尚未实现 Time Player。2.04 的 M7 基线只考察近邻概率，M10 和 M11 已补充完整的 t-SNE 降维和联动实验。

[打开带实测结果的练习册](results/m7/classroom.html) · [查看每章预期值与实测值](results/m7/lessons.json) · [查看浏览器遍历记录](results/m7/guide.json)

## 在课堂上使用

* **1.09** 用 SIDS NC 的 FIPS 对齐两组观测。分别将病例数除以出生数并乘以 1000，再按县比较。100 个县里 47 个上升、4 个持平、49 个下降。比较全体出生的合并率和各县率的均值，解释为什么两者的权重不同。
* **1.20** 在合成双螺旋上以半径 0.16 和至少 4 点（含自身）找出核心点。仅连接核心点，得到 131 和 138 点的两组，另有 31 个点未分组。讨论允许边界点入组会如何改变答案。
* **2.12** 沿用第二卷第 5、6 章的 Chicago 三类 Ward 和 K Means 结果。对 77 个社区的 2926 个无序对比较是否同组，两种划分有 40 对不一致，调整 Rand 指数为 0.97063667。对任一划分重新编号后答案应保持不变。

## 运行验收

在仓库根目录运行。将 `GEODA_RESULTS` 设为同一次集成测试的报告目录，内含 `verified.json`、`m3.json`、`m4.json`、`m5.json`、`teaching.json`、`native-models.json` 和 `web-models.json`。以下命令复查现存 UI 证据、重新运行 Rust 和 Python 计算、导出含实测值的离线网页。常规验收只用 Python 标准库和仓库的 Rust 工具链，导出网页另需 Node。

~~~sh
python3 tests/lessons/check.py "$GEODA_RESULTS" &&
node tools/classroom.mts runs/verified-lessons.html "$GEODA_RESULTS/lessons.json"
~~~

[验收脚本](../../tests/lessons/check.py) 检查章节顺序和完整性、四份数据摘要、集成测试通过标志、教学报告引用的 M5 摘要、两端选区和箱线图。逐章比对键名、值和数组顺序，浮点参考值保留八位小数，绝对容差 6e-9，相对容差 1e-12。每章再篡改一项实测值，要求 33 个负例都被拒绝。成功时在报告目录生成 `lessons.json`，记录 33 组 `expected` 与 `observed`、覆盖范围和输入证据摘要。旧报告只能复查旧版界面行为，发布前应重新运行两端集成测试。

## 独立重建判分值

[参考计算](../../tests/lessons/reference.py) 读取原版 GeoDa 的 [Guerry](../../tests/reference/guerry-legacy.json) 和 [Chicago](../../tests/reference/chicago-legacy.json) 参考结果并使用 NumPy、SciPy 和 Shapely 2 独立计算补充题。它只读取原始样本、原版基准、[教学任务](../../tests/lessons/chapters.tsv) 与教材目录，不读取 GeoDa Next 实测报告。以下可选命令核对教材目录并在临时目录重建，避免常规验收依赖网络。

~~~sh
mkdir -p runs/lessons-source
for i in 1 2; do
  curl -fsSL "https://lanselin.github.io/introbook_vol${i}/" -o "runs/lessons-source/$i.html"
done
python3 tests/lessons/reference.py runs/lessons-source > runs/lessons-source/reference.json
cmp runs/lessons-source/reference.json tests/lessons/catalog.json
~~~

[输入摘要](../../tests/lessons/inputs.json) 包含现有的 Guerry 和 Chicago，以及取自原版 GeoDa 示例库的 SIDS NC 和 Spirals。原版仓库只在追溯样本时需要。[提取脚本](../../tests/lessons/extract.py) 以只读方式打开数据库，按原始记录序号导出所需字段。测试样本的出处应随再分发保留，公开分发前需核对原数据的许可条款。

~~~sh
python3 tests/lessons/extract.py ../geoda/BuildTools/CommonDistFiles/web_plugins/samples.sqlite runs/lessons-source/data
cmp runs/lessons-source/data/sids.geojson tests/lessons/data/sids.geojson
cmp runs/lessons-source/data/spirals.csv tests/lessons/data/spirals.csv
~~~
