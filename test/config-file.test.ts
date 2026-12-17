import {expect} from 'chai'
import * as fs from 'fs-extra'
import path from 'node:path'

import {getConfigFilePath, setAccessTokenConfig} from '../src/utils'
import {tempDir} from './utils'

const isWindows = process.platform === 'win32'
// root ignores file permissions, so read-only folders cannot be tested as root.
const isRoot = process.getuid?.() === 0
const permissions = (file: string) => fs.statSync(file).mode.toString(8).slice(-3)

describe('Config file', () => {
  let originalConfigDir: string | undefined

  beforeEach(() => {
    originalConfigDir = process.env.HMD_CLI_CONFIG_DIR
  })

  afterEach(() => {
    if (originalConfigDir === undefined) delete process.env.HMD_CLI_CONFIG_DIR
    else process.env.HMD_CLI_CONFIG_DIR = originalConfigDir
  })

  it('returns the path without creating the folder or config.json', () => {
    const configDir = path.join(tempDir(), 'hackmd')
    process.env.HMD_CLI_CONFIG_DIR = configDir

    const configPath = getConfigFilePath()

    expect(configPath).to.equal(path.join(configDir, 'config.json'))
    expect(fs.existsSync(configDir)).to.equal(false)
  })

  it('saves the access token when the folder exists without config.json', () => {
    const configDir = tempDir()
    process.env.HMD_CLI_CONFIG_DIR = configDir

    setAccessTokenConfig('my-token')

    expect(fs.readJsonSync(path.join(configDir, 'config.json'))).to.deep.equal({accessToken: 'my-token'})
  })

  it('keeps an existing config.json', () => {
    const configDir = tempDir()
    process.env.HMD_CLI_CONFIG_DIR = configDir
    const configPath = path.join(configDir, 'config.json')
    fs.writeJsonSync(configPath, {hackmdAPIEndpointURL: 'https://example.com/v1'})

    setAccessTokenConfig('my-token')

    expect(fs.readJsonSync(configPath)).to.deep.equal({
      accessToken: 'my-token',
      hackmdAPIEndpointURL: 'https://example.com/v1',
    })
  })

  if (!isWindows) {
    it('creates a new folder and config.json that only the user can read', () => {
      const configDir = path.join(tempDir(), 'hackmd')
      process.env.HMD_CLI_CONFIG_DIR = configDir

      setAccessTokenConfig('my-token')

      expect(permissions(configDir)).to.equal('700')
      expect(permissions(path.join(configDir, 'config.json'))).to.equal('600')
    })

    it('makes config.json private when saving the access token', () => {
      const configDir = tempDir()
      process.env.HMD_CLI_CONFIG_DIR = configDir
      const configPath = path.join(configDir, 'config.json')
      fs.writeJsonSync(configPath, {}, {mode: 0o644})
      fs.chmodSync(configPath, 0o644)

      setAccessTokenConfig('my-token')

      expect(permissions(configPath)).to.equal('600')
    })
  }

  if (!isWindows) {
    it('updates the file config.json links to', () => {
      const configDir = tempDir()
      process.env.HMD_CLI_CONFIG_DIR = configDir
      const configPath = path.join(configDir, 'config.json')
      const targetPath = path.join(tempDir(), 'hackmd.json')
      fs.writeJsonSync(targetPath, {accessToken: 'my-token'})
      fs.symlinkSync(targetPath, configPath)

      setAccessTokenConfig('')

      expect(fs.lstatSync(configPath).isSymbolicLink()).to.equal(true)
      expect(fs.readJsonSync(targetPath)).to.deep.equal({accessToken: ''})
    })

    it('creates the missing file config.json links to', () => {
      const configDir = tempDir()
      process.env.HMD_CLI_CONFIG_DIR = configDir
      const configPath = path.join(configDir, 'config.json')
      const targetDir = tempDir()
      fs.symlinkSync(path.relative(configDir, path.join(targetDir, 'hackmd.json')), configPath)

      setAccessTokenConfig('my-token')

      expect(fs.lstatSync(configPath).isSymbolicLink()).to.equal(true)
      expect(fs.readJsonSync(path.join(targetDir, 'hackmd.json'))).to.deep.equal({accessToken: 'my-token'})
    })
  }

  if (!isWindows && !isRoot) {
    it('returns the path when the folder is read-only and has no config.json', () => {
      const configDir = tempDir()
      process.env.HMD_CLI_CONFIG_DIR = configDir
      fs.chmodSync(configDir, 0o500)

      try {
        expect(getConfigFilePath()).to.equal(path.join(configDir, 'config.json'))
      } finally {
        fs.chmodSync(configDir, 0o700)
      }
    })
  }
})
