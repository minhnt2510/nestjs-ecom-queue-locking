import { Module } from '@nestjs/common';
import { StudioController } from './studio.controller.js';
import { StudioService } from './studio.service.js';
import { StudioStorage } from './studio.storage.js';
import { StudioProvider } from './studio.provider.js';
import { StudioWorkspace } from './studio.workspace.js';
import { StudioWorkspaceController } from './studio.workspace.controller.js';
@Module({
  controllers: [StudioController, StudioWorkspaceController],
  providers: [StudioService, StudioStorage, StudioProvider, StudioWorkspace],
})
export class StudioModule {}
