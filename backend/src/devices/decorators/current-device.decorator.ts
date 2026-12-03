import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { DeviceStatus } from '@prisma/client';

export interface AuthenticatedDevice {
  id: string;
  userId: string;
  status: DeviceStatus;
}

export const CurrentDevice = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedDevice => {
    const request = context.switchToHttp().getRequest();
    return request.device as AuthenticatedDevice;
  },
);