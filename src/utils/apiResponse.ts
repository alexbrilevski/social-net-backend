// The front end expects this response format and these result codes.
export const ResultCode = {
  Success: 0,
  Error: 1,
  CaptchaIsRequired: 10,
} as const;

export type ResultCodeValue = (typeof ResultCode)[keyof typeof ResultCode];

export type ApiResponse<D extends object = object> = {
  data: D;
  resultCode: ResultCodeValue;
  messages: string[];
};

export const success = <D extends object>(data: D): ApiResponse<D> => ({
  data,
  resultCode: ResultCode.Success,
  messages: [],
});

export const failure = (
  messages: string[],
  resultCode: ResultCodeValue = ResultCode.Error,
): ApiResponse => ({ data: {}, resultCode, messages });
