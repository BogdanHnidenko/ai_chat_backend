export const responseMiddleware = (req, res, next) => {
  res.success = (data = {}, statusCode = 200) => {
    if (data === null) data = {}
    res.status(statusCode).json({ status: 'done', data })
  }
  next()
}