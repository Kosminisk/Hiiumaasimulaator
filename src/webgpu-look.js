// Optional WebGPU pass over the finished WebGL frame. The original canvas
// stays underneath, so an unavailable or lost device never blanks the game.
const webgpuLook = (() => {
  let state, starting = false, failed = false;
  const shader = `
    @group(0) @binding(0) var frame: texture_2d<f32>;

    @vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
      let points = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
      return vec4f(points[i], 0, 1);
    }

    fn pixel(p: vec2i) -> vec3f {
      let limit = vec2i(textureDimensions(frame)) - vec2i(1);
      return textureLoad(frame, clamp(p, vec2i(0), limit), 0).rgb;
    }

    @fragment fn grade(@builtin(position) position: vec4f) -> @location(0) vec4f {
      let p = vec2i(position.xy);
      let centre = pixel(p);
      let surround = (pixel(p + vec2i(1, 0)) + pixel(p - vec2i(1, 0)) +
                      pixel(p + vec2i(0, 1)) + pixel(p - vec2i(0, 1))) * .25;
      let rgb = centre + clamp(centre - surround, vec3f(-.16), vec3f(.16)) * .2;
      let light = dot(rgb, vec3f(.2126, .7152, .0722));
      let contrast = (light - .5) * light * (1. - light) * .32;
      return vec4f(clamp(rgb + (rgb - vec3f(light)) * .07 + vec3f(contrast), vec3f(0), vec3f(1)), 1);
    }
  `;
  function hide() {
    if (state) state.canvas.hidden = true;
  }
  function fail() {
    failed = true;
    if (!state) return;
    state.context.unconfigure();
    state.canvas.remove();
    state.device.destroy();
    state = null;
  }
  async function start(source) {
    starting = true;
    let device;
    try {
      const adapter = await navigator.gpu?.requestAdapter();
      if (!adapter) return fail();
      device = await adapter.requestDevice();
      const output = document.createElement("canvas");
      output.hidden = true;
      output.setAttribute("aria-hidden", "true");
      output.style.pointerEvents = "none";
      const context = output.getContext("webgpu");
      if (!context) { device.destroy(); return fail(); }
      const format = navigator.gpu.getPreferredCanvasFormat();
      const code = device.createShaderModule({ code: shader });
      const pipeline = await device.createRenderPipelineAsync({
        layout: "auto",
        vertex: { module: code, entryPoint: "vertex" },
        fragment: { module: code, entryPoint: "grade", targets: [{ format }] },
        primitive: { topology: "triangle-list" },
      });
      output.dataset.webgpuLook = "";
      source.after(output);
      state = { canvas: output, context, device, format, pipeline };
      device.lost.then(fail);
      device.addEventListener("uncapturederror", (event) => {
        event.preventDefault();
        console.warn("WebGPU pilditöötlus:", event.error.message);
        fail();
      });
    } catch (error) {
      console.warn("WebGPU pilditöötlus:", error.message);
      device?.destroy();
      fail();
    } finally {
      starting = false;
    }
  }
  function draw(source) {
    if (failed || !source?.width || !source.height) return hide();
    if (!state) {
      if (!starting) start(source);
      return;
    }
    const { width, height } = source;
    const { canvas, context, device, format, pipeline } = state;
    try {
      if (!state.texture || canvas.width !== width || canvas.height !== height) {
        state.texture?.destroy();
        Object.assign(canvas, { width, height });
        context.configure({ device, format, alphaMode: "opaque" });
        state.texture = device.createTexture({
          size: [width, height],
          format: "rgba8unorm",
          usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
        });
        state.frame = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: state.texture.createView() }],
        });
      }
      device.queue.copyExternalImageToTexture({ source }, { texture: state.texture }, [width, height]);
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: "clear", clearValue: [0, 0, 0, 1], storeOp: "store" }],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, state.frame);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
      canvas.hidden = false;
    } catch (error) {
      console.warn("WebGPU pilditöötlus:", error.message);
      fail();
    }
  }
  return { draw, hide };
})();
