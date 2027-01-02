cmake_minimum_required(VERSION 3.24)
project(aiworld_client VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
option(AIWORLD_TESTS "Build the tests" ON)
option(AIWORLD_HOST "Build the PC adapter and example; needs libcurl" ON)
option(AIWORLD_TIDY "Run clang-tidy on the client (.clang-tidy)" OFF)

include(FetchContent)
FetchContent_Declare(json
  URL https://github.com/nlohmann/json/releases/download/v3.12.0/json.tar.xz
  URL_HASH SHA256=42f6e95cad6ec532fd372391373363b62a14af6d771056dbfc86160e6dfff7aa)
FetchContent_MakeAvailable(json)

if(MSVC)
  set(AIWORLD_WARNINGS /W4 /WX)
else()
  set(AIWORLD_WARNINGS -Wall -Wextra -Wpedantic -Werror)
endif()

add_library(aiworld_client STATIC src/client.cpp src/c_api.cpp)
target_include_directories(aiworld_client PUBLIC include)
target_link_libraries(aiworld_client PRIVATE nlohmann_json::nlohmann_json)
target_compile_options(aiworld_client PRIVATE ${AIWORLD_WARNINGS})

if(AIWORLD_HOST)
  find_package(CURL REQUIRED)
  add_executable(aiworld-console host/curl_http.cpp)
  target_link_libraries(aiworld-console PRIVATE aiworld_client CURL::libcurl)
  target_compile_options(aiworld-console PRIVATE ${AIWORLD_WARNINGS})
endif()

# Our code only: the test framework's headers do not pass the analyzer.
if(AIWORLD_TIDY)
  set_property(TARGET aiworld_client PROPERTY CXX_CLANG_TIDY clang-tidy)
  if(AIWORLD_HOST)
    set_property(TARGET aiworld-console PROPERTY CXX_CLANG_TIDY clang-tidy)
  endif()
endif()

if(AIWORLD_TESTS)
  enable_testing()
  FetchContent_Declare(doctest
    URL https://github.com/doctest/doctest/archive/refs/tags/v2.4.12.tar.gz
    URL_HASH SHA256=73381c7aa4dee704bd935609668cf41880ea7f19fa0504a200e13b74999c2d70)
  FetchContent_MakeAvailable(doctest)
  add_executable(aiworld_tests tests/client_test.cpp)
  target_link_libraries(aiworld_tests PRIVATE aiworld_client doctest::doctest)
  add_test(NAME client COMMAND aiworld_tests)
  if(AIWORLD_HOST)
    find_program(NODE node REQUIRED)
    add_test(NAME adapter COMMAND ${NODE} ${CMAKE_CURRENT_SOURCE_DIR}/tests/adapter.mjs $<TARGET_FILE:aiworld-console>)
  endif()
endif()
