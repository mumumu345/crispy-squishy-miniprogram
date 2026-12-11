/**
 * 微信小程序一键上传脚本（基于官方 miniprogram-ci）
 * 用法: node scripts/upload.js [版本号] [版本备注]
 */
const path = require('path');
const fs = require('fs');
const ci = require('miniprogram-ci');

const rootDir = path.join(__dirname, '..');
const projectConfigPath = path.join(rootDir, 'project.config.json');
const deployConfigPath = path.join(rootDir, '..', 'deploy.config.json');

const projectConfig = JSON.parse(fs.readFileSync(projectConfigPath, 'utf8'));
const deployConfig = fs.existsSync(deployConfigPath)
  ? JSON.parse(fs.readFileSync(deployConfigPath, 'utf8'))
  : { wechatMiniProgram: {} };

const appid = (deployConfig.wechatMiniProgram && deployConfig.wechatMiniProgram.appId) || projectConfig.appid;
const privateKeyPath = deployConfig.wechatMiniProgram && deployConfig.wechatMiniProgram.privateKeyPath;

if (!appid || appid === 'touristappid') {
  console.error('错误：尚未配置真实的微信小程序 AppID！');
  process.exit(1);
}
if (!privateKeyPath || !fs.existsSync(privateKeyPath)) {
  console.error('错误：找不到微信小程序代码上传密钥文件:', privateKeyPath);
  process.exit(1);
}

const version = process.argv[2] || '1.0.0';
const desc = process.argv[3] || '脆皮捏捏模拟器首发版本：8款多风格脆皮捏捏 + ASMR音效与震动反馈';

async function main() {
  const project = new ci.Project({
    appid,
    type: 'miniProgram',
    projectPath: rootDir,
    privateKeyPath,
    ignores: ['node_modules/**/*', 'scripts/**/*', 'preview/**/*', 'package*.json']
  });

  console.log(`正在上传小程序 [${appid}] 版本 v${version}...`);
  const uploadResult = await ci.upload({
    project,
    version,
    desc,
    setting: {
      es6: true,
      es7: true,
      minify: true,
      minifyJS: true,
      minifyWXML: true,
      minifyWXSS: true,
      autoPrefixWXSS: true
    },
    onProgressUpdate: (info) => {
      if (info && info._msg) {
        console.log('->', info._msg);
      }
    }
  });

  console.log('上传成功！结果：', JSON.stringify(uploadResult, null, 2));
}

main().catch((err) => {
  console.error('上传失败：', err.message || err);
  process.exit(1);
});
