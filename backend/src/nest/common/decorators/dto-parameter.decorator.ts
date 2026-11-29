import { Body, Query, Type } from "@nestjs/common";

function bindDtoType(parameterDecorator: ParameterDecorator, dtoType: Type<unknown>): ParameterDecorator {
  return (target, propertyKey, parameterIndex) => {
    parameterDecorator(target, propertyKey, parameterIndex);
    if (propertyKey === undefined) return;

    const reflectedTypes = Reflect.getMetadata("design:paramtypes", target, propertyKey);
    const parameterTypes: unknown[] = Array.isArray(reflectedTypes) ? [...reflectedTypes] : [];
    parameterTypes[parameterIndex] = dtoType;
    Reflect.defineMetadata("design:paramtypes", parameterTypes, target, propertyKey);
  };
}

export function BodyDto(dtoType: Type<unknown>): ParameterDecorator {
  return bindDtoType(Body(), dtoType);
}

export function QueryDto(dtoType: Type<unknown>): ParameterDecorator {
  return bindDtoType(Query(), dtoType);
}
