import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";

export type ApiConfigurationUrls = {
  backdrop?: string;
  poster?: string;
  profile?: string;
};

export type Genre = {
  id: number;
  name: string;
};

export type HomeState = {
  url: ApiConfigurationUrls;
  genres: Record<string, Genre>;
};

const initialState: HomeState = {
  url: {},
  genres: {},
};

export const homeSlice = createSlice({
  name: "home",
  initialState,
  reducers: {
    getApiConfiguration: (state, action: PayloadAction<ApiConfigurationUrls>) => {
      state.url = action.payload;
    },
    getGenres: (state, action: PayloadAction<Record<string, Genre>>) => {
      state.genres = action.payload;
    },
  },
});

// Action creators are generated for each case reducer function
export const { getApiConfiguration, getGenres } = homeSlice.actions;

export default homeSlice.reducer;
