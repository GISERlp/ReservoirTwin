# ReservoirTwin 计算引擎适配层（engines/）

本目录用于隔离未来接入的离线/在线科学计算与水文模型推理适配器，严禁将模型权重训练脚本直接耦合进 `app/modules/*/router.py`：

- **二期规划**：
  1. `differentiable_reservoir.py`：封装 `data/07_results.zip` 中已率定的 PyTorch 可微水库放流模型（如 `mardang_26F_model.pt` / `mardang_26G_model.pt`），支持前端修改入库过程线或调度目标库容后按需重算；
  2. `task_runner.py`：当单次推演耗时 > 2 s 时接入异步任务队列（`Redis + ARQ`），Web 接口立即返回 `job_id`，避免阻塞 FastAPI 事件循环。
