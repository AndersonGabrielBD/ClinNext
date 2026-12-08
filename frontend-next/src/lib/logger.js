// Logger mínimo: só escreve no console fora de produção.
// Em produção o console fica acessível a extensões e ferramentas de captura,
// e as mensagens podem conter dados clínicos — por isso fica mudo.

const enabled = process.env.NODE_ENV !== 'production'

const noop = () => {}

export const logger = {
  debug: enabled ? (...args) => console.debug(...args) : noop,
  info: enabled ? (...args) => console.info(...args) : noop,
  log: enabled ? (...args) => console.log(...args) : noop,
  warn: enabled ? (...args) => console.warn(...args) : noop,
  error: enabled ? (...args) => console.error(...args) : noop,
}

export default logger
