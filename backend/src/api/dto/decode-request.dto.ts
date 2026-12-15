import {
  IsBoolean,
  IsString,
  IsNotEmpty,
  IsIn,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { MAX_KEY_INPUT_LENGTH } from '../../key/key-codec';

/** Request body for POST /decode. */
export class DecodeRequestDto {
  @IsString()
  @IsNotEmpty()
  cryptogram!: string;

  @IsIn(['png', 'svg'])
  format!: 'png' | 'svg';

  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_KEY_INPUT_LENGTH)
  key!: string;

  /**
   * Ignored: the key embeds its own size (FEAT-022) and the image is always
   * parsed at that size. Still accepted, with any value, so clients that
   * send it keep working instead of failing on a field with no effect.
   */
  @IsOptional()
  size?: unknown;

  /**
   * When true, the response also carries what the frontend needs to animate
   * the decoding block by block (FEAT-017). Off by default: it multiplies the
   * response size.
   */
  @IsOptional()
  @IsBoolean()
  steps?: boolean;
}
