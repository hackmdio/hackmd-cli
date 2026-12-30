import type {CommentPermissionType, CreateNoteOptions, NotePermissionRole} from '@hackmd/api'

import {Flags} from '@oclif/core'
import fs from 'node:fs'

import HackMDCommand from '../../command'
import {
  commentPermission, editor, noteContent, noteDescription, notePermission, noteTags, noteTitle, parentFolderId, teamPath,
} from '../../flags'
import {openEditor} from '../../open-editor'
import {checkTableOptions, table, tableFlags} from '../../table'
import {safeStdinRead, temporaryMD} from '../../utils'

export default class Create extends HackMDCommand {
  static description = 'Create a team note'
  static examples = [
    `$ hackmd-cli team-notes create --teamPath=CLI-test --content='# A new note' --readPermission=owner --writePermission=owner --commentPermission=disabled
ID                     Title                            User Path              Team Path
────────────────────── ──────────────────────────────── ────────────────────── ────────
raUuSTetT5uQbqQfLnz9lA A new note                       gvfz2UB5THiKABQJQnLs6Q null     `,

    [
      '$ hackmd-cli team-notes create --teamPath=CLI-test ',
      '--parentFolderId=fc7a3d48-4a07-4cbf-bf4f-e65dd896e01c ',
      "--content='# A new note' --readPermission=owner ",
      '--writePermission=owner --commentPermission=disabled\n',
      'ID                     Title                            User Path              Team Path\n',
      '────────────────────── ──────────────────────────────── ────────────────────── ────────\n',
      'raUuSTetT5uQbqQfLnz9lA A new note                       gvfz2UB5THiKABQJQnLs6Q null     ',
    ].join(''),

    'Or you can pipe content via Unix pipeline:',
    'cat README.md | hackmd-cli team-notes create --teamPath=CLI-test',
    "hackmd-cli team-notes create --teamPath=CLI-test --title='My note' --description='Short summary'",
  ]
  static flags = {
    commentPermission,
    content: noteContent,
    description: noteDescription,
    editor,
    help: Flags.help({char: 'h'}),
    parentFolderId,
    readPermission: notePermission(),
    tags: noteTags,
    teamPath,
    title: noteTitle,
    writePermission: notePermission(),
    ...tableFlags(),
  }

  async run() {
    const {flags} = await this.parse(Create)
    const columns = {
      id: {
        header: 'ID',
      },
      tags: {
        get: (row: object) => ('tags' in row && Array.isArray(row.tags) ? row.tags : []).join(', '),
      },
      teamPath: {
        header: 'Team path',
      },
      title: {},
      userPath: {
        header: 'User path',
      },
    }
    checkTableOptions(columns, flags)

    const pipeString = safeStdinRead()

    const {commentPermission, content, description, parentFolderId, readPermission, tags, teamPath, title, writePermission} = flags
    const options: CreateNoteOptions & {tags?: string[]} = {
      commentPermission: commentPermission as CommentPermissionType,
      content: pipeString || content,
      description,
      parentFolderId,
      readPermission: readPermission as NotePermissionRole,
      title,
      writePermission: writePermission as NotePermissionRole,
    }

    if (tags !== undefined) {
      options.tags = tags.split(',').map((t: string) => t.trim()).filter(Boolean)
    }

    if (!teamPath) {
      this.error('Flag teamPath could not be empty')
    }

    if (flags.editor) {
      try {
        const mdFile = temporaryMD()
        await openEditor(mdFile)

        options.content = fs.readFileSync(mdFile).toString()
      } catch (error) {
        this.error(error as Error)
      }
    }

    try {
      const APIClient = await this.getAPIClient()
      const note = await APIClient.createTeamNote(teamPath, options as CreateNoteOptions)

      table([note], columns, {
        printLine: this.log.bind(this),
        ...flags,
      })
    } catch (error) {
      this.log('Create team note failed')
      this.error(error as Error)
    }
  }
}
