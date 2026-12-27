import config from './playwright.config'
process.env.MK_OFFLINE = '1'
export default { ...config, webServer: undefined }
