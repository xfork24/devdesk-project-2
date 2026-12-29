"""分页摘要：summary(total, page, size) 返回「第 a–b 条，共 total 条」。"""


def _is_valid_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def summary(total, page, size):
    if not (_is_valid_int(total) and _is_valid_int(page) and _is_valid_int(size)):
        raise ValueError("total/page/size 必须是整数")
    if total < 0 or page < 1 or size < 1:
        raise ValueError("参数超出合法范围：total >= 0、page >= 1、size >= 1")
    if total == 0:
        return "没有记录"
    max_page = (total + size - 1) // size
    if page > max_page:
        raise ValueError("页码越界")
    a = (page - 1) * size + 1
    b = min(page * size, total)
    return f"第 {a}–{b} 条，共 {total} 条"
