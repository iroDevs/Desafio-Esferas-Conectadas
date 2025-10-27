import { Module } from '@nestjs/common';
import { PosGateway } from './pos.gateway';

@Module({
  providers: [PosGateway]
})
export class AppModule {}
